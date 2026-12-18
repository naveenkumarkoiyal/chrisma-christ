"""Pydantic schemas for Anonymous Chat.

PRIVACY INVARIANT:
- `MaskedMessageOut` NEVER includes `sender_id`, `email`, or `avatar_url`.
- `CounterpartyOut` NEVER includes `user_id` or `email`.
- `ConversationSummaryOut` NEVER includes `santa_id`, `recipient_id`, or `assignment_id`.
"""

from datetime import datetime
from pydantic import BaseModel, Field

from app.models.enums import MessageStatus, SenderRole


class EnsureConversationRequest(BaseModel):
    group_id: str


class SendMessageRequest(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


class CounterpartyOut(BaseModel):
    display_name: str
    avatar_url: str | None = None
    role: SenderRole


class MaskedMessageOut(BaseModel):
    id: str
    conversation_id: str
    sender_role: SenderRole
    sender_display_name: str
    is_mine: bool
    body: str
    status: MessageStatus
    delivered_at: datetime | None = None
    read_at: datetime | None = None
    created_at: datetime


class ConversationSummaryOut(BaseModel):
    id: str
    group_id: str
    group_name: str
    my_role: SenderRole
    counterparty: CounterpartyOut
    unread_count: int
    last_message_preview: str | None = None
    last_message_at: datetime | None = None
    created_at: datetime


class MessagePageOut(BaseModel):
    conversation_id: str
    my_role: SenderRole
    counterparty: CounterpartyOut
    messages: list[MaskedMessageOut]
    has_more: bool


class MarkReadResponseOut(BaseModel):
    conversation_id: str
    updated_count: int
