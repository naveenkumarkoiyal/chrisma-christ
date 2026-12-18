"""WebSocket ConnectionManager with per-viewer identity masking."""

from collections import defaultdict
from dataclasses import dataclass

from fastapi import WebSocket

from app.models.chat import Message
from app.models.enums import SenderRole
from app.services.chat_service import serialize_message_for_viewer


@dataclass(eq=False)
class ConnectedClient:
    websocket: WebSocket
    user_id: str
    role: SenderRole


class ConnectionManager:
    def __init__(self):
        self._rooms: dict[str, set[ConnectedClient]] = defaultdict(set)

    async def connect(
        self, conversation_id: str, websocket: WebSocket, user_id: str, role: SenderRole
    ) -> ConnectedClient:
        await websocket.accept()
        client = ConnectedClient(websocket=websocket, user_id=user_id, role=role)
        self._rooms[conversation_id].add(client)
        return client

    def disconnect(self, conversation_id: str, client: ConnectedClient) -> None:
        room = self._rooms.get(conversation_id)
        if not room:
            return
        room.discard(client)
        if not room:
            self._rooms.pop(conversation_id, None)

    def has_counterparty_online(self, conversation_id: str, sender_role: SenderRole) -> bool:
        room = self._rooms.get(conversation_id, set())
        return any(c.role != sender_role for c in room)

    async def broadcast_masked_message(
        self, conversation_id: str, msg: Message, recipient_display_name: str
    ) -> None:
        """Send each connected participant their role-appropriate masked message payload."""
        room = list(self._rooms.get(conversation_id, set()))
        stale: list[ConnectedClient] = []
        for client in room:
            masked = serialize_message_for_viewer(msg, client.role, recipient_display_name)
            payload = {"type": "message.new", "message": masked.model_dump(mode="json")}
            try:
                await client.websocket.send_json(payload)
            except Exception:
                stale.append(client)
        for client in stale:
            self.disconnect(conversation_id, client)

    async def broadcast_read_receipt(
        self, conversation_id: str, reader_role: SenderRole, updated_count: int
    ) -> None:
        room = list(self._rooms.get(conversation_id, set()))
        stale: list[ConnectedClient] = []
        for client in room:
            if client.role == reader_role:
                continue
            try:
                await client.websocket.send_json(
                    {
                        "type": "message.status",
                        "conversation_id": conversation_id,
                        "status": "READ",
                        "updated_count": updated_count,
                    }
                )
            except Exception:
                stale.append(client)
        for client in stale:
            self.disconnect(conversation_id, client)


ws_manager = ConnectionManager()
