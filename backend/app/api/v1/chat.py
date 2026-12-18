"""Anonymous Chat REST API endpoints."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.chat import (
    ConversationSummaryOut,
    EnsureConversationRequest,
    MarkReadResponseOut,
    MaskedMessageOut,
    MessagePageOut,
    SendMessageRequest,
)
from app.services import chat_service

router = APIRouter(prefix="/conversations", tags=["Anonymous Chat"])


@router.get("", response_model=list[ConversationSummaryOut])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return chat_service.list_user_conversations(db, current_user)


@router.post("", response_model=ConversationSummaryOut)
def ensure_conversation(
    payload: EnsureConversationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return chat_service.ensure_conversation_for_group(db, payload.group_id, current_user)


@router.get("/{conversation_id}/messages", response_model=MessagePageOut)
def get_messages(
    conversation_id: str,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return chat_service.get_conversation_messages(
        db, conversation_id, current_user, limit=limit, offset=offset
    )


@router.post(
    "/{conversation_id}/messages",
    response_model=MaskedMessageOut,
    status_code=status.HTTP_201_CREATED,
)
def send_message(
    conversation_id: str,
    payload: SendMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return chat_service.send_message_rest(db, conversation_id, current_user, payload.body)


@router.post("/{conversation_id}/read", response_model=MarkReadResponseOut)
def mark_read(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return chat_service.mark_conversation_read(db, conversation_id, current_user)
