"""Secret Assignment Engine — cryptographically secure, atomic, privacy-preserving derangement.

Security & Privacy Invariants:
1. Uses Python's `secrets` module exclusively for CSPRNG randomness.
2. Enforces exact derangement (every participant gives to 1, receives from 1, never self).
3. Acquires row-level lock (`FOR UPDATE`) + atomic conditional status transition (`OPEN -> SHUFFLING -> LOCKED`)
   to prevent concurrent or duplicate shuffle requests.
4. NEVER exposes the full assignment mapping to any caller (including group owners).
"""

import secrets

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from app.models.assignment import Assignment
from app.models.chat import Conversation
from app.models.enums import GroupStatus, NotificationType
from app.models.group import Group, GroupMember
from app.models.notification import Notification
from app.models.user import User, utcnow
from app.schemas.assignment import (
    GroupResetRequest,
    MyAssignmentOut,
    ShuffleResponseOut,
    ShuffleValidationOut,
)
from app.schemas.group import GroupDetailOut
from app.services.group_service import _to_group_detail, require_group_membership

MIN_PARTICIPANTS = 3


def generate_secure_derangement(participant_ids: list[str]) -> dict[str, str]:
    """Generate a cryptographically secure derangement mapping giver_id -> recipient_id.

    Uses rejection-sampled Fisher-Yates with `secrets.randbelow()` so every valid
    derangement (including multi-cycle derangements for n >= 4) is uniformly likely,
    with Sattolo's single-cycle algorithm as a guaranteed-termination fallback.
    """
    unique_ids = list(dict.fromkeys(participant_ids))
    n = len(unique_ids)
    if n < MIN_PARTICIPANTS:
        raise ValueError(f"At least {MIN_PARTICIPANTS} distinct participants are required.")

    recipients: list[str] | None = None

    # Rejection-sampled Fisher-Yates (expected iterations ~= e ~= 2.718 for all n >= 3)
    for _ in range(64):
        candidate = unique_ids.copy()
        for i in range(n - 1, 0, -1):
            j = secrets.randbelow(i + 1)
            candidate[i], candidate[j] = candidate[j], candidate[i]
        if all(candidate[idx] != unique_ids[idx] for idx in range(n)):
            recipients = candidate
            break

    # Deterministic-termination fallback: Sattolo's cycle (always a derangement)
    if recipients is None:
        candidate = unique_ids.copy()
        for i in range(n - 1, 0, -1):
            j = secrets.randbelow(i)  # strictly < i
            candidate[i], candidate[j] = candidate[j], candidate[i]
        recipients = candidate

    mapping = dict(zip(unique_ids, recipients))
    validate_derangement(unique_ids, mapping)
    return mapping


def validate_derangement(participant_ids: list[str], mapping: dict[str, str]) -> None:
    """Assert mathematical derangement invariants before writing to PostgreSQL."""
    expected = set(participant_ids)
    if len(mapping) != len(expected):
        raise ValueError("Derangement length mismatch.")
    if set(mapping.keys()) != expected:
        raise ValueError("Not every participant was assigned as a giver.")
    if set(mapping.values()) != expected:
        raise ValueError("Duplicate or missing recipients detected.")
    for giver_id, recipient_id in mapping.items():
        if giver_id == recipient_id:
            raise ValueError("Self-assignment violation detected.")


def validate_shuffle_readiness(
    db: Session, group_id: str, current_user: User
) -> ShuffleValidationOut:
    group, _ = require_group_membership(db, group_id, current_user.id)
    member_count = db.scalar(
        select(func.count(GroupMember.id)).where(GroupMember.group_id == group.id)
    ) or 0

    if group.is_locked or group.status != GroupStatus.OPEN:
        return ShuffleValidationOut(
            group_id=group.id,
            can_shuffle=False,
            member_count=member_count,
            status=group.status,
            reason="Group has already been shuffled and locked.",
        )

    if member_count < MIN_PARTICIPANTS:
        return ShuffleValidationOut(
            group_id=group.id,
            can_shuffle=False,
            member_count=member_count,
            status=group.status,
            reason=f"At least {MIN_PARTICIPANTS} participants are required to shuffle.",
        )

    return ShuffleValidationOut(
        group_id=group.id,
        can_shuffle=True,
        member_count=member_count,
        status=group.status,
        reason=None,
    )


def initiate_shuffle(db: Session, group_id: str, current_user: User) -> ShuffleResponseOut:
    """Atomically shuffle a group and lock assignments.

    Any authorized group member can initiate the shuffle once there are >= 3 participants.
    Concurrent requests are serialized via `FOR UPDATE` (PostgreSQL) AND an atomic
    conditional `UPDATE ... WHERE status = 'OPEN' AND is_locked = false`.
    """
    # Step 1: Verify membership before acquiring write lock
    require_group_membership(db, group_id, current_user.id)

    # Step 2: Acquire row lock on the group (PostgreSQL enforces FOR UPDATE)
    stmt = select(Group).where(Group.id == group_id)
    if db.bind and db.bind.dialect.name != "sqlite":
        stmt = stmt.with_for_update()
    group = db.scalar(stmt)
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found.")

    # Step 3: Atomic compare-and-swap transition OPEN -> SHUFFLING to block concurrent shuffles
    claim_result = db.execute(
        update(Group)
        .where(
            Group.id == group_id,
            Group.status == GroupStatus.OPEN,
            Group.is_locked.is_(False),
        )
        .values(status=GroupStatus.SHUFFLING)
    )
    if claim_result.rowcount != 1:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Shuffle is already in progress or assignments are already locked.",
        )

    # Step 4: Load participants and enforce minimum participant count
    participant_ids = list(
        db.scalars(select(GroupMember.user_id).where(GroupMember.group_id == group_id)).all()
    )
    if len(participant_ids) < MIN_PARTICIPANTS:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"At least {MIN_PARTICIPANTS} participants are required to initiate the shuffle.",
        )

    # Step 5: Compute and validate cryptographically secure derangement
    derangement = generate_secure_derangement(participant_ids)
    now = utcnow()

    # Step 6: Insert assignments, 1:1 anonymous conversations, and anonymous notifications atomically
    for giver_id, recipient_id in derangement.items():
        assignment = Assignment(
            group_id=group_id,
            giver_id=giver_id,
            recipient_id=recipient_id,
        )
        db.add(assignment)
        db.flush()  # Obtain assignment.id for the 1:1 conversation

        db.add(
            Conversation(
                group_id=group_id,
                assignment_id=assignment.id,
                santa_id=giver_id,
                recipient_id=recipient_id,
            )
        )
        db.add(
            Notification(
                user_id=giver_id,
                group_id=group_id,
                type=NotificationType.SHUFFLE_COMPLETED,
                title=f"Secret Santa Ready in {group.name}!",
                body="Tap to open your mystery gift box and discover who you're gifting.",
                data={"group_id": group_id},
            )
        )

    # Step 7: Lock the group atomically
    db.execute(
        update(Group)
        .where(Group.id == group_id)
        .values(status=GroupStatus.LOCKED, is_locked=True, shuffled_at=now)
    )
    db.commit()

    return ShuffleResponseOut(
        group_id=group_id,
        status=GroupStatus.LOCKED,
        is_locked=True,
        shuffled_at=now,
        participant_count=len(participant_ids),
        message="Secret Santa assignments have been securely generated and locked.",
    )


def get_my_assignment(db: Session, group_id: str, current_user: User) -> MyAssignmentOut:
    """Return ONLY the authenticated user's own secret recipient. Never exposes other pairs."""
    group, _ = require_group_membership(db, group_id, current_user.id)
    if not group.is_locked or group.status != GroupStatus.LOCKED:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This group has not been shuffled yet.",
        )

    assignment = db.scalar(
        select(Assignment).where(
            Assignment.group_id == group_id,
            Assignment.giver_id == current_user.id,
        )
    )
    if not assignment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No assignment found for your account in this group.",
        )

    if assignment.recipient_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Invalid self-assignment detected.",
        )

    recipient = db.get(User, assignment.recipient_id)
    conversation = db.scalar(
        select(Conversation).where(Conversation.assignment_id == assignment.id)
    )
    if not recipient or not conversation:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Assignment record is incomplete.",
        )

    if assignment.revealed_at is None:
        assignment.revealed_at = utcnow()
        db.commit()
        db.refresh(assignment)

    return MyAssignmentOut(
        group_id=group.id,
        group_name=group.name,
        recipient_id=recipient.id,
        recipient_display_name=recipient.display_name,
        recipient_avatar_url=recipient.avatar_url,
        recipient_bio=recipient.bio,
        recipient_wishlist_notes=recipient.wishlist_notes,
        conversation_id=conversation.id,
        revealed_at=assignment.revealed_at,
    )


def reset_group_assignments(
    db: Session, group_id: str, current_user: User, payload: GroupResetRequest
) -> GroupDetailOut:
    """Owner-only group reset with explicit group-name confirmation."""
    group, membership = require_group_membership(db, group_id, current_user.id)
    if group.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the group owner can reset Secret Santa assignments.",
        )
    if payload.confirm_group_name.strip() != group.name.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Confirmation group name does not match.",
        )

    # Clear conversations/messages via cascade when deleting assignments
    db.execute(delete(Conversation).where(Conversation.group_id == group.id))
    db.execute(delete(Assignment).where(Assignment.group_id == group.id))
    group.status = GroupStatus.OPEN
    group.is_locked = False
    group.shuffled_at = None

    member_ids = db.scalars(
        select(GroupMember.user_id).where(GroupMember.group_id == group.id)
    ).all()
    for uid in member_ids:
        db.add(
            Notification(
                user_id=uid,
                group_id=group.id,
                type=NotificationType.GROUP_RESET,
                title=f"{group.name} was reset",
                body="The group owner reset the Secret Santa round. You can shuffle again when ready.",
                data={"group_id": group.id},
            )
        )

    db.commit()
    db.refresh(group)
    return _to_group_detail(db, group, membership)
