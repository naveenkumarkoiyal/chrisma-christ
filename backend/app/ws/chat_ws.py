"""Real-time Anonymous Chat WebSocket endpoint."""

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
import jwt
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.user import User
from app.services import chat_service
from app.ws.connection_manager import ws_manager

router = APIRouter(tags=["WebSocket Chat"])


@router.websocket("/ws/conversations/{conversation_id}")
async def conversation_websocket(
    websocket: WebSocket,
    conversation_id: str,
    token: str = Query(..., min_length=10),
    db: Session = Depends(get_db),
):
    # Authenticate JWT before accepting the WebSocket handshake
    try:
        payload = decode_access_token(token)
        user_id = payload["sub"]
    except jwt.PyJWTError:
        await websocket.close(code=4401, reason="Unauthorized")
        return

    user = db.get(User, user_id)
    if not user or not user.is_active:
        await websocket.close(code=4401, reason="Unauthorized")
        return

    # Authorize strictly as Santa or Recipient of this conversation
    try:
        _, viewer_role = chat_service.require_conversation_participant(db, conversation_id, user.id)
    except HTTPException:
        await websocket.close(code=4403, reason="Forbidden")
        return

    client = await ws_manager.connect(conversation_id, websocket, user.id, viewer_role)
    try:
        while True:
            event = await websocket.receive_json()
            event_type = event.get("type")

            if event_type == "message.send":
                body = str(event.get("body", ""))
                counterparty_online = ws_manager.has_counterparty_online(
                    conversation_id, viewer_role
                )
                try:
                    msg, _, _, recipient_user = chat_service.create_message(
                        db,
                        conversation_id,
                        user,
                        body,
                        mark_delivered=counterparty_online,
                    )
                except HTTPException as exc:
                    await websocket.send_json({"type": "error", "detail": exc.detail})
                    continue

                await ws_manager.broadcast_masked_message(
                    conversation_id, msg, recipient_user.display_name
                )

            elif event_type == "message.read":
                res = chat_service.mark_conversation_read(db, conversation_id, user)
                if res.updated_count > 0:
                    await ws_manager.broadcast_read_receipt(
                        conversation_id, viewer_role, res.updated_count
                    )

            elif event_type == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        ws_manager.disconnect(conversation_id, client)
    finally:
        ws_manager.disconnect(conversation_id, client)
