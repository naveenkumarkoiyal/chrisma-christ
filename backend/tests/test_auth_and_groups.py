"""Phase 2 tests: Authentication, Sessions, Password Recovery, Groups, and Invitations."""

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

    # Create group
    created = client.post(
        "/api/v1/groups",
        headers=h_owner,
        json={"name": "Chennai Christmas 2026", "budget_limit": 1500, "currency": "INR"},
    )
    assert created.status_code == 201
    group = created.json()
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
