"""Domain enums shared across SQLAlchemy models and Pydantic schemas."""

from enum import Enum


class GroupStatus(str, Enum):
    OPEN = "OPEN"
    SHUFFLING = "SHUFFLING"
    LOCKED = "LOCKED"


class MemberRole(str, Enum):
    OWNER = "OWNER"
    MEMBER = "MEMBER"


class SenderRole(str, Enum):
    SANTA = "SANTA"
    RECIPIENT = "RECIPIENT"


class MessageStatus(str, Enum):
    SENT = "SENT"
    DELIVERED = "DELIVERED"
    READ = "READ"


class NotificationType(str, Enum):
    GROUP_INVITE = "GROUP_INVITE"
    MEMBER_JOINED = "MEMBER_JOINED"
    SHUFFLE_COMPLETED = "SHUFFLE_COMPLETED"
    NEW_SECRET_MESSAGE = "NEW_SECRET_MESSAGE"
    GROUP_RESET = "GROUP_RESET"


class DevicePlatform(str, Enum):
    IOS = "IOS"
    ANDROID = "ANDROID"
