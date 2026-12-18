"""Phase 3 tests: Secret Assignment Engine, Derangement, Concurrency, Privacy & DB Constraints."""

from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.models.assignment import Assignment
from app.models.group import Group
from app.models.user import User
from app.services.assignment_service import generate_secure_derangement
from tests.conftest import register_and_login


def test_derangement_algorithm_invariants_stress():
    with pytest.raises(ValueError):
        generate_secure_derangement(["u1", "u2"])

    for size in (3, 4, 5, 10, 50):
        participants = [f"user-{i}" for i in range(size)]
        for _ in range(100):
            mapping = generate_secure_derangement(participants)
            assert len(mapping) == size
            assert set(mapping.keys()) == set(participants)
            assert set(mapping.values()) == set(participants)
            assert all(giver != recipient for giver, recipient in mapping.items())


def _setup_group_with_members(client, count: int):
    users = []
    for i in range(count):
        data, headers = register_and_login(client, f"member{i}@example.com", f"Member {i}")
        users.append((data["user"], headers))

    group = client.post(
        "/api/v1/groups",
        headers=users[0][1],
        json={"name": "Office Secret Santa"},
    ).json()
    code = group["active_invite_code"]

    for _, headers in users[1:]:
        res = client.post("/api/v1/groups/join", headers=headers, json={"code": code})
        assert res.status_code == 200

    return group["id"], users


def test_shuffle_requires_minimum_three_participants(client):
    group_id, users = _setup_group_with_members(client, 2)

    val = client.post(f"/api/v1/groups/{group_id}/shuffle/validate", headers=users[0][1])
    assert val.status_code == 200
    assert val.json()["can_shuffle"] is False

    res = client.post(f"/api/v1/groups/{group_id}/shuffle", headers=users[0][1])
    assert res.status_code == 422


def test_any_member_can_shuffle_and_privacy_is_strictly_enforced(client):
    group_id, users = _setup_group_with_members(client, 5)
    _, h_outsider = register_and_login(client, "spy@example.com", "Spy")

    # Non-owner member (users[2]) initiates shuffle
    shuffle_res = client.post(f"/api/v1/groups/{group_id}/shuffle", headers=users[2][1])
    assert shuffle_res.status_code == 200
    body = shuffle_res.json()
    assert body["status"] == "LOCKED"
    assert body["is_locked"] is True
    # Shuffle response must never leak any assignment list or recipient info
    assert "assignments" not in body
    assert "recipient_id" not in body

    # Duplicate shuffle rejected
    dup = client.post(f"/api/v1/groups/{group_id}/shuffle", headers=users[0][1])
    assert dup.status_code == 409

    # Outsider blocked from reading assignment
    assert client.get(f"/api/v1/groups/{group_id}/assignment/me", headers=h_outsider).status_code == 403

    # Each member retrieves ONLY their own recipient -> exact derangement verified
    seen_recipients = set()
    for user, headers in users:
        my_res = client.get(f"/api/v1/groups/{group_id}/assignment/me", headers=headers)
        assert my_res.status_code == 200
        payload = my_res.json()
        assert payload["recipient_id"] != user["id"]
        assert payload["conversation_id"]
        assert payload["revealed_at"] is not None
        seen_recipients.add(payload["recipient_id"])

    assert seen_recipients == {u["id"] for u, _ in users}

    # Joining or leaving after lock is blocked
    _, h_late = register_and_login(client, "late@example.com", "Latecomer")
    detail = client.get(f"/api/v1/groups/{group_id}", headers=users[0][1]).json()
    assert (
        client.post("/api/v1/groups/join", headers=h_late, json={"code": detail["active_invite_code"]}).status_code
        == 409
    )
    assert client.delete(f"/api/v1/groups/{group_id}/leave", headers=users[1][1]).status_code == 409


def test_concurrent_shuffle_requests_allow_only_one_winner(client, db_session_factory):
    group_id, users = _setup_group_with_members(client, 4)

    def _trigger(headers):
        return client.post(f"/api/v1/groups/{group_id}/shuffle", headers=headers).status_code

    with ThreadPoolExecutor(max_workers=4) as pool:
        statuses = list(pool.map(_trigger, [h for _, h in users]))

    assert statuses.count(200) == 1, f"Expected exactly 1 winner, got {statuses}"
    assert statuses.count(409) == 3, f"Expected 3 conflicts, got {statuses}"

    with db_session_factory() as db:
        rows = db.scalars(select(Assignment).where(Assignment.group_id == group_id)).all()
        assert len(rows) == 4


def test_owner_reset_with_confirmation(client):
    group_id, users = _setup_group_with_members(client, 3)
    assert client.post(f"/api/v1/groups/{group_id}/shuffle", headers=users[0][1]).status_code == 200

    # Non-owner cannot reset
    assert (
        client.post(
            f"/api/v1/groups/{group_id}/reset",
            headers=users[1][1],
            json={"confirm_group_name": "Office Secret Santa"},
        ).status_code
        == 403
    )

    # Wrong confirmation name rejected
    assert (
        client.post(
            f"/api/v1/groups/{group_id}/reset",
            headers=users[0][1],
            json={"confirm_group_name": "Wrong Name"},
        ).status_code
        == 400
    )

    # Owner with exact name resets cleanly
    reset_res = client.post(
        f"/api/v1/groups/{group_id}/reset",
        headers=users[0][1],
        json={"confirm_group_name": "Office Secret Santa"},
    )
    assert reset_res.status_code == 200
    assert reset_res.json()["status"] == "OPEN"
    assert reset_res.json()["is_locked"] is False

    # Can shuffle again after reset
    assert client.post(f"/api/v1/groups/{group_id}/shuffle", headers=users[1][1]).status_code == 200


def test_database_constraints_block_self_and_duplicate_assignments(db_session):
    u1 = User(email="a@test.com", password_hash="x", display_name="A")
    u2 = User(email="b@test.com", password_hash="x", display_name="B")
    db_session.add_all([u1, u2])
    db_session.flush()

    g = Group(name="Constraint Test", owner_id=u1.id)
    db_session.add(g)
    db_session.flush()

    # Self-assignment rejected by DB CHECK constraint
    db_session.add(Assignment(group_id=g.id, giver_id=u1.id, recipient_id=u1.id))
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()

    # Duplicate recipient rejected by DB UNIQUE constraint
    u1 = User(email="a2@test.com", password_hash="x", display_name="A2")
    u2 = User(email="b2@test.com", password_hash="x", display_name="B2")
    u3 = User(email="c2@test.com", password_hash="x", display_name="C2")
    db_session.add_all([u1, u2, u3])
    db_session.flush()
    g2 = Group(name="Constraint Test 2", owner_id=u1.id)
    db_session.add(g2)
    db_session.flush()

    db_session.add(Assignment(group_id=g2.id, giver_id=u1.id, recipient_id=u3.id))
    db_session.add(Assignment(group_id=g2.id, giver_id=u2.id, recipient_id=u3.id))
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()
