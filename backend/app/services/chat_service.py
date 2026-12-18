"""Anonymous Chat service enforcing the Mystery Identity System on every query and message."""

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app.models.assignment import Assignment
from app.models.chat import Conversation, Message
from app.models.enums import GroupStatus, MessageStatus, NotificationType, SenderRole
from app.models.group import Group
from app.models.user import User, utcnow
from app.schemas.chat import (
    ConversationSummaryOut,
    CounterpartyOut,
    MarkReadResponseOut,
    MaskedMessageOut,
    MessagePageOut,
)
from app.services.group_service import require_group_membership
from app.services.notification_service import create_and_dispatch_notification

SECRET_SANTA_ALIAS = "Your Secret Santa"


def require_conversation_participant(
    db: Session, conversation_id: str, user_id: str
) -> tuple[Conversation, SenderRole]:
    """Authorize ONLY the conversation's Secret Santa or assigned Recipient (blocks IDOR)."""
    conv = db.get(Conversation, conversation_id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    if user_id == conv.santa_id:
        return conv, SenderRole.SANTA
    if user_id == conv.recipient_id:
        return conv, SenderRole.RECIPIENT
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have access to this private conversation.",
    )


def build_counterparty_view(
    viewer_role: SenderRole, recipient_user: User
) -> CounterpartyOut:
    """Project counterparty identity according to Mystery Identity rules.

    - Santa sees the recipient's real display_name and avatar_url.
    - Recipient ALWAYS sees "Your Secret Santa" with avatar_url=None.
    """
    if viewer_role == SenderRole.SANTA:
        return CounterpartyOut(
            display_name=recipient_user.display_name,
            avatar_url=recipient_user.avatar_url,
            role=SenderRole.RECIPIENT,
        )
    return CounterpartyOut(
        display_name=SECRET_SANTA_ALIAS,
        avatar_url=None,
        role=SenderRole.SANTA,
    )


def serialize_message_for_viewer(
    msg: Message, viewer_role: SenderRole, recipient_display_name: str
) -> MaskedMessageOut:
    """Serialize a message without EVER exposing `sender_id` or Santa's identity."""
    is_mine = msg.sender_role == viewer_role
    if msg.sender_role == SenderRole.SANTA:
        sender_display_name = "You (Secret Santa)" if is_mine else SECRET_SANTA_ALIAS
    else:
        sender_display_name = "You" if is_mine else recipient_display_name

    return MaskedMessageOut(
        id=msg.id,
        conversation_id=msg.conversation_id,
        sender_role=msg.sender_role,
        sender_display_name=sender_display_name,
        is_mine=is_mine,
        body=msg.body,
        status=msg.status,
        delivered_at=msg.delivered_at,
        read_at=msg.read_at,
        created_at=msg.created_at,
    )


def _to_conversation_summary(
    db: Session, conv: Conversation, viewer_role: SenderRole
) -> ConversationSummaryOut:
    group = db.get(Group, conv.group_id)
    recipient = db.get(User, conv.recipient_id)
    if not group or not recipient:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Conversation references missing records.",
        )

    counterparty_role = (
        SenderRole.RECIPIENT if viewer_role == SenderRole.SANTA else SenderRole.SANTA
    )
    unread_count = db.scalar(
        select(func.count(Message.id)).where(
            Message.conversation_id == conv.id,
            Message.sender_role == counterparty_role,
            Message.read_at.is_(None),
        )
    ) or 0

    last_msg = db.scalar(
        select(Message)
        .where(Message.conversation_id == conv.id)
        .order_by(Message.created_at.desc())
        .limit(1)
    )

    return ConversationSummaryOut(
        id=conv.id,
        group_id=conv.group_id,
        group_name=group.name,
        my_role=viewer_role,
        counterparty=build_counterparty_view(viewer_role, recipient),
        unread_count=unread_count,
        last_message_preview=last_msg.body[:100] if last_msg else None,
        last_message_at=last_msg.created_at if last_msg else None,
        created_at=conv.created_at,
    )


def list_user_conversations(db: Session, current_user: User) -> list[ConversationSummaryOut]:
    """List all active anonymous conversations where user is either Santa or Recipient."""
    convs = db.scalars(
        select(Conversation)
        .where(
            or_(
                Conversation.santa_id == current_user.id,
                Conversation.recipient_id == current_user.id,
            )
        )
        .order_by(Conversation.updated_at.desc())
    ).all()

    summaries: list[ConversationSummaryOut] = []
    for conv in convs:
        viewer_role = (
            SenderRole.SANTA if conv.santa_id == current_user.id else SenderRole.RECIPIENT
        )
        summaries.append(_to_conversation_summary(db, conv, viewer_role))
    return summaries


def ensure_conversation_for_group(
    db: Session, group_id: str, current_user: User
) -> ConversationSummaryOut:
    """Return the user's Santa->Recipient conversation for a locked group."""
    group, _ = require_group_membership(db, group_id, current_user.id)
    if not group.is_locked or group.status != GroupStatus.LOCKED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Conversations are available only after the group shuffle is complete.",
        )

    assignment = db.scalar(
        select(Assignment).where(
            Assignment.group_id == group_id,
            Assignment.giver_id == current_user.id,
        )
    )
    if not assignment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignment not found.")

    conv = db.scalar(select(Conversation).where(Conversation.assignment_id == assignment.id))
    if not conv:
        conv = Conversation(
            group_id=group.id,
            assignment_id=assignment.id,
            santa_id=assignment.giver_id,
            recipient_id=assignment.recipient_id,
        )
        db.add(conv)
        db.commit()
        db.refresh(conv)

    return _to_conversation_summary(db, conv, SenderRole.SANTA)


def get_conversation_messages(
    db: Session,
    conversation_id: str,
    current_user: User,
    *,
    limit: int = 50,
    offset: int = 0,
) -> MessagePageOut:
    conv, viewer_role = require_conversation_participant(db, conversation_id, current_user.id)
    recipient = db.get(User, conv.recipient_id)
    if not recipient:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Recipient missing.")

    safe_limit = min(max(limit, 1), 100)
    rows = db.scalars(
        select(Message)
        .where(Message.conversation_id == conv.id)
        .order_by(Message.created_at.desc())
        .limit(safe_limit + 1)
        .offset(offset)
    ).all()

    has_more = len(rows) > safe_limit
    page_rows = list(reversed(rows[:safe_limit]))

    return MessagePageOut(
        conversation_id=conv.id,
        my_role=viewer_role,
        counterparty=build_counterparty_view(viewer_role, recipient),
        messages=[
            serialize_message_for_viewer(m, viewer_role, recipient.display_name) for m in page_rows
        ],
        has_more=has_more,
    )


def create_message(
    db: Session,
    conversation_id: str,
    current_user: User,
    body: str,
    *,
    mark_delivered: bool = False,
) -> tuple[Message, Conversation, SenderRole, User]:
    """Persist a message and emit a strictly anonymized notification for the counterparty."""
    conv, sender_role = require_conversation_participant(db, conversation_id, current_user.id)
    cleaned = body.strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Message body cannot be empty.",
        )

    recipient_user = db.get(User, conv.recipient_id)
    if not recipient_user:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Recipient missing.")

    now = utcnow()
    msg = Message(
        conversation_id=conv.id,
        sender_id=current_user.id,
        sender_role=sender_role,
        body=cleaned,
        status=MessageStatus.DELIVERED if mark_delivered else MessageStatus.SENT,
        delivered_at=now if mark_delivered else None,
    )
    conv.updated_at = now
    db.add(msg)
    db.flush()

    # Create anonymized notification for the counterparty
    if sender_role == SenderRole.SANTA:
        target_user_id = conv.recipient_id
        notif_title = SECRET_SANTA_ALIAS
        notif_body = "You received a new secret message!"
    else:
        target_user_id = conv.santa_id
        notif_title = f"Message from {recipient_user.display_name}"
        notif_body = "Your Secret Santa recipient sent a message."

    create_and_dispatch_notification(
        db,
        user_id=target_user_id,
        group_id=conv.group_id,
        notif_type=NotificationType.NEW_SECRET_MESSAGE,
        title=notif_title,
        body=notif_body,
        data={"conversation_id": conv.id, "group_id": conv.group_id},
        commit=False,
    )

    db.commit()
    db.refresh(msg)
    return msg, conv, sender_role, recipient_user


def send_message_rest(
    db: Session, conversation_id: str, current_user: User, body: str
) -> MaskedMessageOut:
    msg, _, sender_role, recipient_user = create_message(db, conversation_id, current_user, body)
    return serialize_message_for_viewer(msg, sender_role, recipient_user.display_name)


def mark_conversation_read(
    db: Session, conversation_id: str, current_user: User
) -> MarkReadResponseOut:
    conv, viewer_role = require_conversation_participant(db, conversation_id, current_user.id)
    counterparty_role = (
        SenderRole.RECIPIENT if viewer_role == SenderRole.SANTA else SenderRole.SANTA
    )
    now = utcnow()
    res = db.execute(
        update(Message)
        .where(
            Message.conversation_id == conv.id,
            Message.sender_role == counterparty_role,
            Message.read_at.is_(None),
        )
        .values(
            status=MessageStatus.READ,
            read_at=now,
            delivered_at=func.coalesce(Message.delivered_at, now),
        )
    )
    db.commit()
    return MarkReadResponseOut(conversation_id=conv.id, updated_count=res.rowcount or 0)
