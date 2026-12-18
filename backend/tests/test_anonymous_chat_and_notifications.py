"""Phase 4 tests: Anonymous Chat, WebSockets, Mystery Identity Privacy, and Notifications."""

import json

import pytest
from starlette.websockets import WebSocketDisconnect

from app.services.notification_service import scrub_notification_data
from tests.conftest import register_and_login


def _create_shuffled_three_user_group(client):
    users = []
    for email, name in [
        ("naveen@example.com", "Naveen"),
        ("arun@example.com", "Arun"),
        ("priya@example.com", "Priya"),
    ]:
        data, headers = register_and_login(client, email, name)
        users.append({"user": data["user"], "token": data["access_token"], "headers": headers})

    group = client.post(
        "/api/v1/groups",
        headers=users[0]["headers"],
        json={"name": "Family Christmas"},
    ).json()
    code = group["active_invite_code"]
    for u in users[1:]:
        assert client.post("/api/v1/groups/join", headers=u["headers"], json={"code": code}).status_code == 200

    assert client.post(f"/api/v1/groups/{group['id']}/shuffle", headers=users[0]["headers"]).status_code == 200
    return group["id"], users


def test_mystery_identity_chat_rest_and_idor_blocking(client):
    group_id, users = _create_shuffled_three_user_group(client)

    # Pick users[0] as Santa and find their assigned Recipient + the third bystander
    santa = users[0]
    my_assign = client.get(
        f"/api/v1/groups/{group_id}/assignment/me", headers=santa["headers"]
    ).json()
    conv_id = my_assign["conversation_id"]
    recipient = next(u for u in users if u["user"]["id"] == my_assign["recipient_id"])
    bystander = next(
        u for u in users if u["user"]["id"] not in (santa["user"]["id"], recipient["user"]["id"])
    )

    # Bystander (even another group member!) is blocked with 403 on every chat endpoint
    assert client.get(f"/api/v1/conversations/{conv_id}/messages", headers=bystander["headers"]).status_code == 403
    assert (
        client.post(
            f"/api/v1/conversations/{conv_id}/messages",
            headers=bystander["headers"],
            json={"body": "Sneaking in"},
        ).status_code
        == 403
    )

    # Santa sends a message via REST
    sent = client.post(
        f"/api/v1/conversations/{conv_id}/messages",
        headers=santa["headers"],
        json={"body": "Hey! Any favorite book genres?"},
    )
    assert sent.status_code == 201
    sent_json = sent.json()
    assert sent_json["is_mine"] is True
    assert sent_json["sender_role"] == "SANTA"
    assert "sender_id" not in sent_json

    # Recipient fetches messages -> MUST see "Your Secret Santa" and ZERO Santa identity leakage
    rec_page = client.get(
        f"/api/v1/conversations/{conv_id}/messages", headers=recipient["headers"]
    )
    assert rec_page.status_code == 200
    rec_data = rec_page.json()
    raw_dump = json.dumps(rec_data)

    assert rec_data["counterparty"]["display_name"] == "Your Secret Santa"
    assert rec_data["counterparty"]["avatar_url"] is None
    assert rec_data["messages"][0]["sender_display_name"] == "Your Secret Santa"
    assert rec_data["messages"][0]["is_mine"] is False
    assert "sender_id" not in rec_data["messages"][0]
    assert santa["user"]["id"] not in raw_dump
    assert santa["user"]["email"] not in raw_dump
    assert santa["user"]["display_name"] not in raw_dump

    # Recipient's notification center has anonymous alert with zero Santa identity
    notifs = client.get("/api/v1/notifications", headers=recipient["headers"]).json()
    msg_notif = next(n for n in notifs if n["type"] == "NEW_SECRET_MESSAGE")
    assert msg_notif["title"] == "Your Secret Santa"
    notif_dump = json.dumps(msg_notif)
    assert santa["user"]["id"] not in notif_dump
    assert santa["user"]["display_name"] not in notif_dump
    assert santa["user"]["email"] not in notif_dump

    # Recipient marks conversation read -> unread_count drops to 0
    read_res = client.post(f"/api/v1/conversations/{conv_id}/read", headers=recipient["headers"])
    assert read_res.status_code == 200
    assert read_res.json()["updated_count"] == 1

    convs = client.get("/api/v1/conversations", headers=recipient["headers"]).json()
    my_conv = next(c for c in convs if c["id"] == conv_id)
    assert my_conv["unread_count"] == 0
    assert my_conv["counterparty"]["display_name"] == "Your Secret Santa"


def test_realtime_websocket_chat_masking_and_unauthorized_rejection(client):
    group_id, users = _create_shuffled_three_user_group(client)
    santa = users[0]
    my_assign = client.get(
        f"/api/v1/groups/{group_id}/assignment/me", headers=santa["headers"]
    ).json()
    conv_id = my_assign["conversation_id"]
    recipient = next(u for u in users if u["user"]["id"] == my_assign["recipient_id"])
    bystander = next(
        u for u in users if u["user"]["id"] not in (santa["user"]["id"], recipient["user"]["id"])
    )

    # Unauthorized bystander rejected on WebSocket
    with pytest.raises(WebSocketDisconnect) as exc_info:
        with client.websocket_connect(
            f"/api/v1/ws/conversations/{conv_id}?token={bystander['token']}"
        ):
            pass
    assert exc_info.value.code == 4403

    # Santa and Recipient connect simultaneously
    with client.websocket_connect(
        f"/api/v1/ws/conversations/{conv_id}?token={santa['token']}"
    ) as ws_santa, client.websocket_connect(
        f"/api/v1/ws/conversations/{conv_id}?token={recipient['token']}"
    ) as ws_recipient:
        ws_santa.send_json({"type": "message.send", "body": "Ho ho ho! Coffee or tea?"})

        santa_evt = ws_santa.receive_json()
        rec_evt = ws_recipient.receive_json()

        assert santa_evt["type"] == "message.new"
        assert santa_evt["message"]["is_mine"] is True
        assert santa_evt["message"]["status"] == "DELIVERED"

        assert rec_evt["type"] == "message.new"
        assert rec_evt["message"]["is_mine"] is False
        assert rec_evt["message"]["sender_display_name"] == "Your Secret Santa"
        assert "sender_id" not in rec_evt["message"]
        assert santa["user"]["display_name"] not in json.dumps(rec_evt)

        # Recipient sends read receipt -> Santa receives READ status event
        ws_recipient.send_json({"type": "message.read"})
        status_evt = ws_santa.receive_json()
        assert status_evt["type"] == "message.status"
        assert status_evt["status"] == "READ"
        assert status_evt["updated_count"] == 1

        # Recipient replies -> Santa sees recipient's real name
        ws_recipient.send_json({"type": "message.send", "body": "Specialty coffee please!"})
        santa_reply = ws_santa.receive_json()
        rec_reply = ws_recipient.receive_json()
        assert santa_reply["message"]["sender_display_name"] == recipient["user"]["display_name"]
        assert santa_reply["message"]["is_mine"] is False
        assert rec_reply["message"]["is_mine"] is True


def test_device_registration_and_notification_scrubbing(client):
    _, headers = register_and_login(client, "device@example.com", "Device User")

    reg = client.post(
        "/api/v1/devices",
        headers=headers,
        json={"platform": "ANDROID", "expo_push_token": "ExponentPushToken[abc123]"},
    )
    assert reg.status_code == 201
    device_id = reg.json()["id"]

    # Upsert same token
    reg2 = client.post(
        "/api/v1/devices",
        headers=headers,
        json={
            "platform": "ANDROID",
            "expo_push_token": "ExponentPushToken[abc123]",
            "fcm_token": "fcm-xyz-999",
        },
    )
    assert reg2.status_code == 201
    assert reg2.json()["id"] == device_id
    assert reg2.json()["fcm_token"] == "fcm-xyz-999"

    # Unregister
    assert client.delete(f"/api/v1/devices/{device_id}", headers=headers).status_code == 204

    # Privacy scrubber strips forbidden identity keys
    cleaned = scrub_notification_data(
        {"group_id": "g1", "sender_id": "leak", "santa_name": "Naveen", "conversation_id": "c1"}
    )
    assert cleaned == {"group_id": "g1", "conversation_id": "c1"}
