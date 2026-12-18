"""Pydantic schemas for the Secret Assignment Engine.

PRIVACY INVARIANT: No schema in this module may represent a list of assignments
or expose a giver_id alongside a recipient_id.
"""

from datetime import datetime
from pydantic import BaseModel, Field

from app.models.enums import GroupStatus


class ShuffleValidationOut(BaseModel):
    group_id: str
    can_shuffle: bool
    member_count: int
    min_required: int = 3
    status: GroupStatus
    reason: str | None = None


class ShuffleResponseOut(BaseModel):
    """Returned after a successful shuffle. NEVER includes assignment mappings."""

    group_id: str
    status: GroupStatus
    is_locked: bool
    shuffled_at: datetime
    participant_count: int
    message: str


class MyAssignmentOut(BaseModel):
    """Strictly scoped to the authenticated giver's own secret recipient."""

    group_id: str
    group_name: str
    recipient_id: str
    recipient_display_name: str
    recipient_avatar_url: str | None = None
    recipient_bio: str | None = None
    recipient_wishlist_notes: str | None = None
    conversation_id: str
    revealed_at: datetime | None = None


class GroupResetRequest(BaseModel):
    confirm_group_name: str = Field(min_length=1, max_length=120)
