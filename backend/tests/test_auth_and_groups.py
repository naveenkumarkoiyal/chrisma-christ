"""Phase 2 tests: Authentication, Sessions, Password Recovery, Groups, and Invitations."""

from types import SimpleNamespace
import pytest
from sqlalchemy import select

from app.core import email_validation
from app.models.assignment import Assignment
from app.models.chat import Conversation, Message
from app.models.group import Group, GroupMember, Invitation
from app.models.notification import Notification
from tests.conftest import register_and_login


def test_auth_lifecycle_and_password_recovery(client):
    # Register
    reg, headers = register_and_login(client, "naveen@example.com", "Naveen")
    assert reg["user"]["email"] == "naveen@example.com"
    assert reg["user"]["display_name"] == "Naveen"

    # Duplicate email rejected
    dup = client.post(
        "/api/v1/auth/register",
        json={"email": "NAVEEN@example.com", "password": "Password123!", "display_name": "Dup"},
    )
    assert dup.status_code == 409

    # Profile fetch & update
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    upd = client.patch(
        "/api/v1/auth/me",
        headers=headers,
        json={"wishlist_notes": "Books, specialty coffee"},
    )
    assert upd.status_code == 200
    assert upd.json()["wishlist_notes"] == "Books, specialty coffee"

    # Refresh token rotation & replay prevention
    ref = client.post("/api/v1/auth/refresh", json={"refresh_token": reg["refresh_token"]})
    assert ref.status_code == 200
    new_refresh = ref.json()["refresh_token"]
    assert new_refresh != reg["refresh_token"]

    replay = client.post("/api/v1/auth/refresh", json={"refresh_token": reg["refresh_token"]})
    assert replay.status_code == 401

    # Logout revokes refresh token
    out = client.post(
        "/api/v1/auth/logout",
        headers=headers,
        json={"refresh_token": new_refresh},
    )
    assert out.status_code == 204
    after_out = client.post("/api/v1/auth/refresh", json={"refresh_token": new_refresh})
    assert after_out.status_code == 401

    # Password reset flow
    req = client.post("/api/v1/auth/password-reset/request", json={"email": "naveen@example.com"})
    assert req.status_code == 202
    reset_token = req.json()["reset_token"]
    assert reset_token

    confirm = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": reset_token, "new_password": "NewFestivePassword2026!"},
    )
    assert confirm.status_code == 200

    # Old password fails, new password succeeds
    old_login = client.post(
        "/api/v1/auth/login",
        json={"email": "naveen@example.com", "password": "MerryXmas2026!"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "naveen@example.com", "password": "NewFestivePassword2026!"},
    )
    assert new_login.status_code == 200


def test_group_management_invitations_and_access_control(client):
    _, h_owner = register_and_login(client, "owner@example.com", "Naveen")
    _, h_member = register_and_login(client, "arun@example.com", "Arun")
    _, h_outsider = register_and_login(client, "outsider@example.com", "Outsider")

    # Create group (no budget/currency money fields)
    created = client.post(
        "/api/v1/groups",
        headers=h_owner,
        json={"name": "Holiday Exchange 2026"},
    )
    assert created.status_code == 201
    group = created.json()
    assert "budget_limit" not in group
    assert "currency" not in group
    group_id = group["id"]
    invite_code = group["active_invite_code"]
    assert invite_code and len(invite_code) == 8
    assert group["can_shuffle"] is False

    # Outsider blocked from reading group or members (IDOR check)
    assert client.get(f"/api/v1/groups/{group_id}", headers=h_outsider).status_code == 403
    assert client.get(f"/api/v1/groups/{group_id}/members", headers=h_outsider).status_code == 403

    # Member joins via code
    joined = client.post("/api/v1/groups/join", headers=h_member, json={"code": invite_code})
    assert joined.status_code == 200
    assert joined.json()["member_count"] == 2

    # Non-owner cannot update group settings
    assert (
        client.patch(
            f"/api/v1/groups/{group_id}",
            headers=h_member,
            json={"name": "Hijacked Name"},
        ).status_code
        == 403
    )

    # Owner updates group settings
    updated = client.patch(
        f"/api/v1/groups/{group_id}",
        headers=h_owner,
        json={"description": "Bring wrapped gifts!"},
    )
    assert updated.status_code == 200
    assert updated.json()["description"] == "Bring wrapped gifts!"

    # Member generates a fresh invite code
    inv = client.post(f"/api/v1/groups/{group_id}/invitations", headers=h_member, json={"max_uses": 5})
    assert inv.status_code == 201
    assert inv.json()["code"] != invite_code

    # Member leaves while group is OPEN
    left = client.delete(f"/api/v1/groups/{group_id}/leave", headers=h_member)
    assert left.status_code == 204
    assert client.get(f"/api/v1/groups/{group_id}", headers=h_member).status_code == 403


@pytest.mark.parametrize(
    "bad_email",
    [
        "user@test.com",
        "user@dummy.com",
        "user@fake.com",
        "user@mailinator.com",
        "user@sub.mailinator.com",
        "user@yopmail.com",
        "user@tempmail.com",
        "user@domain.invalid",
        "user@myhost.local",
    ],
)
def test_dummy_and_disposable_emails_rejected_on_register(client, bad_email):
    res = client.post(
        "/api/v1/auth/register",
        json={"email": bad_email, "password": "ValidPassword2026!", "display_name": "Tester"},
    )
    assert res.status_code == 422, res.text


def test_validate_real_email_checks_dns_mx_and_reserved_domains(monkeypatch):
    with pytest.raises(ValueError):
        email_validation.validate_real_email(
            "user@example.com", check_dns=False, allow_example_domain=False
        )

    def _fake_validate_no_mx(addr, check_deliverability=False, dns_resolver=None):
        return SimpleNamespace(normalized=addr, domain="parked-no-mx.org", mx=[])

    monkeypatch.setattr(email_validation, "validate_email", _fake_validate_no_mx)
    with pytest.raises(ValueError, match="MX"):
        email_validation.validate_real_email("user@parked-no-mx.org", check_dns=True)

    def _fake_validate_with_mx(addr, check_deliverability=False, dns_resolver=None):
        return SimpleNamespace(
            normalized=addr,
            domain="gmail.com",
            mx=[(5, "gmail-smtp-in.l.google.com")],
        )

    monkeypatch.setattr(email_validation, "validate_email", _fake_validate_with_mx)
    assert (
        email_validation.validate_real_email("User.Name@gmail.com", check_dns=True)
        == "user.name@gmail.com"
    )


def test_owner_only_delete_group_cleans_up_all_records(client, db_session_factory):
    _, h_owner = register_and_login(client, "del-owner@example.com", "Owner")
    _, h_member1 = register_and_login(client, "del-m1@example.com", "Member One")
    _, h_member2 = register_and_login(client, "del-m2@example.com", "Member Two")
    _, h_outsider = register_and_login(client, "del-out@example.com", "Outsider")

    group = client.post(
        "/api/v1/groups",
        headers=h_owner,
        json={"name": "Delete Me Group"},
    ).json()
    group_id = group["id"]
    code = group["active_invite_code"]

    assert client.post("/api/v1/groups/join", headers=h_member1, json={"code": code}).status_code == 200
    assert client.post("/api/v1/groups/join", headers=h_member2, json={"code": code}).status_code == 200
    assert client.post(f"/api/v1/groups/{group_id}/shuffle", headers=h_owner).status_code == 200

    assign = client.get(f"/api/v1/groups/{group_id}/assignment/me", headers=h_owner).json()
    assert (
        client.post(
            f"/api/v1/conversations/{assign['conversation_id']}/messages",
            headers=h_owner,
            json={"body": "Secret clue before deleting"},
        ).status_code
        == 201
    )

    # Outsider and non-owner member cannot delete
    assert client.delete(f"/api/v1/groups/{group_id}", headers=h_outsider).status_code == 403
    assert client.delete(f"/api/v1/groups/{group_id}", headers=h_member1).status_code == 403

    # Owner deletes group cleanly
    deleted = client.delete(f"/api/v1/groups/{group_id}", headers=h_owner)
    assert deleted.status_code == 204
    assert client.get(f"/api/v1/groups/{group_id}", headers=h_owner).status_code == 404

    with db_session_factory() as db:
        assert db.scalar(select(Group).where(Group.id == group_id)) is None
        assert db.scalars(select(GroupMember).where(GroupMember.group_id == group_id)).all() == []
        assert db.scalars(select(Invitation).where(Invitation.group_id == group_id)).all() == []
        assert db.scalars(select(Assignment).where(Assignment.group_id == group_id)).all() == []
        assert db.scalars(select(Conversation).where(Conversation.group_id == group_id)).all() == []
        assert db.scalars(select(Message)).all() == []
        assert db.scalars(select(Notification).where(Notification.group_id == group_id)).all() == []
