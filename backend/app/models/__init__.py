"""Export all SQLAlchemy ORM models so Alembic and metadata discovery find them."""

from app.models.assignment import Assignment
from app.models.chat import Conversation, Message
from app.models.enums import (
    DevicePlatform,
    GroupStatus,
    MemberRole,
    MessageStatus,
    NotificationType,
    SenderRole,
)
from app.models.group import Group, GroupMember, Invitation
from app.models.notification import Device, Notification
from app.models.user import PasswordResetToken, RefreshToken, User

__all__ = [
    "Assignment",
    "Conversation",
    "Device",
    "DevicePlatform",
    "Group",
    "GroupMember",
    "GroupStatus",
    "Invitation",
    "MemberRole",
    "Message",
    "MessageStatus",
    "Notification",
    "NotificationType",
    "PasswordResetToken",
    "RefreshToken",
    "SenderRole",
    "User",
]
