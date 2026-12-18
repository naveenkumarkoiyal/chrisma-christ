"""Pydantic schemas for group management and invitations."""

from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import GroupStatus, MemberRole


class CreateGroupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    budget_limit: Decimal | None = Field(default=None, gt=0)
    currency: str = Field(default="INR", min_length=3, max_length=10)
    exchange_date: datetime | None = None


class UpdateGroupRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    budget_limit: Decimal | None = Field(default=None, gt=0)
    currency: str | None = Field(default=None, min_length=3, max_length=10)
    exchange_date: datetime | None = None


class CreateInvitationRequest(BaseModel):
    max_uses: int | None = Field(default=None, gt=0, le=500)
    expires_in_hours: int | None = Field(default=168, gt=0, le=720)


class JoinGroupRequest(BaseModel):
    code: str = Field(min_length=4, max_length=16)


class MemberSummaryOut(BaseModel):
    user_id: str
    display_name: str
    avatar_url: str | None = None
    role: MemberRole
    joined_at: datetime


class InvitationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    group_id: str
    code: str
    invite_link: str
    max_uses: int | None = None
    use_count: int
    expires_at: datetime | None = None
    is_revoked: bool
    created_at: datetime


class GroupSummaryOut(BaseModel):
    id: str
    name: str
    description: str | None = None
    owner_id: str
    status: GroupStatus
    is_locked: bool
    member_count: int
    my_role: MemberRole
    budget_limit: Decimal | None = None
    currency: str
    exchange_date: datetime | None = None
    shuffled_at: datetime | None = None
    created_at: datetime


class GroupDetailOut(GroupSummaryOut):
    active_invite_code: str | None = None
    active_invite_link: str | None = None
    can_shuffle: bool
