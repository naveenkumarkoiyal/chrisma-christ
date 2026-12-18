"""Group management and invitation business logic."""

from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import generate_invite_code
from app.models.assignment import Assignment
from app.models.chat import Conversation, Message
from app.models.enums import GroupStatus, MemberRole, NotificationType
from app.models.group import Group, GroupMember, Invitation
from app.models.notification import Notification
from app.models.user import User, utcnow
from app.schemas.group import (
    CreateGroupRequest,
    CreateInvitationRequest,
    GroupDetailOut,
    GroupSummaryOut,
    InvitationOut,
    JoinGroupRequest,
    MemberSummaryOut,
    UpdateGroupRequest,
)


def _ensure_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def _build_invite_link(code: str) -> str:
    base = get_settings().app_invite_base_url.rstrip("/")
    return f"{base}/{code}"


def _generate_unique_invite_code(db: Session) -> str:
    for _ in range(10):
        code = generate_invite_code(8)
        exists = db.scalar(select(Invitation.id).where(Invitation.code == code))
        if not exists:
            return code
    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Could not generate a unique invitation code.",
    )


def require_group_membership(db: Session, group_id: str, user_id: str) -> tuple[Group, GroupMember]:
    group = db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found.")

    membership = db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == user_id,
        )
    )
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this group.",
        )
    return group, membership


def _to_group_detail(db: Session, group: Group, membership: GroupMember) -> GroupDetailOut:
    member_count = db.scalar(
        select(func.count(GroupMember.id)).where(GroupMember.group_id == group.id)
    ) or 0

    latest_invite = db.scalar(
        select(Invitation)
        .where(Invitation.group_id == group.id, Invitation.is_revoked.is_(False))
        .order_by(Invitation.created_at.desc())
        .limit(1)
    )
    active_code = latest_invite.code if latest_invite else None
    active_link = _build_invite_link(active_code) if active_code else None

    return GroupDetailOut(
        id=group.id,
        name=group.name,
        description=group.description,
        owner_id=group.owner_id,
        status=group.status,
        is_locked=group.is_locked,
        member_count=member_count,
        my_role=membership.role,
        exchange_date=group.exchange_date,
        shuffled_at=group.shuffled_at,
        created_at=group.created_at,
        active_invite_code=active_code,
        active_invite_link=active_link,
        can_shuffle=(group.status == GroupStatus.OPEN and not group.is_locked and member_count >= 3),
    )


def create_group(db: Session, current_user: User, payload: CreateGroupRequest) -> GroupDetailOut:
    group = Group(
        name=payload.name.strip(),
        description=payload.description.strip() if payload.description else None,
        owner_id=current_user.id,
        status=GroupStatus.OPEN,
        is_locked=False,
        exchange_date=payload.exchange_date,
    )
    db.add(group)
    db.flush()

    owner_member = GroupMember(
        group_id=group.id,
        user_id=current_user.id,
        role=MemberRole.OWNER,
    )
    db.add(owner_member)

    code = _generate_unique_invite_code(db)
    invitation = Invitation(
        group_id=group.id,
        created_by=current_user.id,
        code=code,
        expires_at=utcnow() + timedelta(days=30),
    )
    db.add(invitation)
    db.commit()
    db.refresh(group)
    db.refresh(owner_member)

    return _to_group_detail(db, group, owner_member)


def list_user_groups(db: Session, current_user: User) -> list[GroupSummaryOut]:
    rows = db.execute(
        select(Group, GroupMember)
        .join(GroupMember, GroupMember.group_id == Group.id)
        .where(GroupMember.user_id == current_user.id)
        .order_by(Group.created_at.desc())
    ).all()

    results: list[GroupSummaryOut] = []
    for group, membership in rows:
        member_count = db.scalar(
            select(func.count(GroupMember.id)).where(GroupMember.group_id == group.id)
        ) or 0
        results.append(
            GroupSummaryOut(
                id=group.id,
                name=group.name,
                description=group.description,
                owner_id=group.owner_id,
                status=group.status,
                is_locked=group.is_locked,
                member_count=member_count,
                my_role=membership.role,
                exchange_date=group.exchange_date,
                shuffled_at=group.shuffled_at,
                created_at=group.created_at,
            )
        )
    return results


def get_group_detail(db: Session, group_id: str, current_user: User) -> GroupDetailOut:
    group, membership = require_group_membership(db, group_id, current_user.id)
    return _to_group_detail(db, group, membership)


def update_group(
    db: Session, group_id: str, current_user: User, payload: UpdateGroupRequest
) -> GroupDetailOut:
    group, membership = require_group_membership(db, group_id, current_user.id)
    if group.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the group owner can update group settings.",
        )

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(group, field, value)

    db.commit()
    db.refresh(group)
    return _to_group_detail(db, group, membership)


def list_group_members(db: Session, group_id: str, current_user: User) -> list[MemberSummaryOut]:
    require_group_membership(db, group_id, current_user.id)
    rows = db.execute(
        select(GroupMember, User)
        .join(User, User.id == GroupMember.user_id)
        .where(GroupMember.group_id == group_id)
        .order_by(GroupMember.joined_at.asc())
    ).all()

    return [
        MemberSummaryOut(
            user_id=user.id,
            display_name=user.display_name,
            avatar_url=user.avatar_url,
            role=member.role,
            joined_at=member.joined_at,
        )
        for member, user in rows
    ]


def create_invitation(
    db: Session, group_id: str, current_user: User, payload: CreateInvitationRequest
) -> InvitationOut:
    group, _ = require_group_membership(db, group_id, current_user.id)
    if group.is_locked or group.status != GroupStatus.OPEN:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot generate invitations after the group has been shuffled and locked.",
        )

    code = _generate_unique_invite_code(db)
    expires_at = (
        utcnow() + timedelta(hours=payload.expires_in_hours)
        if payload.expires_in_hours is not None
        else None
    )
    invitation = Invitation(
        group_id=group.id,
        created_by=current_user.id,
        code=code,
        max_uses=payload.max_uses,
        expires_at=expires_at,
    )
    db.add(invitation)
    db.commit()
    db.refresh(invitation)

    return InvitationOut(
        id=invitation.id,
        group_id=invitation.group_id,
        code=invitation.code,
        invite_link=_build_invite_link(invitation.code),
        max_uses=invitation.max_uses,
        use_count=invitation.use_count,
        expires_at=invitation.expires_at,
        is_revoked=invitation.is_revoked,
        created_at=invitation.created_at,
    )


def join_group_by_code(db: Session, current_user: User, payload: JoinGroupRequest) -> GroupDetailOut:
    normalized_code = payload.code.strip().upper()
    invitation = db.scalar(select(Invitation).where(Invitation.code == normalized_code))
    if not invitation or invitation.is_revoked:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation code is invalid or revoked.",
        )
    if invitation.expires_at is not None and _ensure_utc(invitation.expires_at) <= utcnow():
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail="Invitation code has expired.",
        )
    if invitation.max_uses is not None and invitation.use_count >= invitation.max_uses:
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail="Invitation code has reached its maximum number of uses.",
        )

    group = db.get(Group, invitation.group_id)
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found.")

    existing_member = db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group.id,
            GroupMember.user_id == current_user.id,
        )
    )
    if existing_member:
        return _to_group_detail(db, group, existing_member)

    if group.is_locked or group.status != GroupStatus.OPEN:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This group has already been shuffled and is locked to new participants.",
        )

    new_member = GroupMember(
        group_id=group.id,
        user_id=current_user.id,
        role=MemberRole.MEMBER,
    )
    db.add(new_member)
    invitation.use_count += 1

    # Notify existing members that a new participant joined
    existing_member_ids = db.scalars(
        select(GroupMember.user_id).where(GroupMember.group_id == group.id)
    ).all()
    for uid in existing_member_ids:
        db.add(
            Notification(
                user_id=uid,
                group_id=group.id,
                type=NotificationType.MEMBER_JOINED,
                title=f"New participant in {group.name}",
                body=f"{current_user.display_name} joined the Secret Santa group.",
                data={"group_id": group.id},
            )
        )

    db.commit()
    db.refresh(new_member)
    return _to_group_detail(db, group, new_member)


def leave_group(db: Session, group_id: str, current_user: User) -> None:
    group, membership = require_group_membership(db, group_id, current_user.id)
    if group.is_locked or group.status != GroupStatus.OPEN:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot leave a group after Secret Santa assignments are locked.",
        )
    if group.owner_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Group owner cannot leave the group directly. Transfer ownership or delete the group.",
        )

    db.delete(membership)
    db.commit()


def delete_group(db: Session, group_id: str, current_user: User) -> None:
    """Owner-only permanent group deletion cleaning up all dependent records."""
    group, _ = require_group_membership(db, group_id, current_user.id)
    if group.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the group owner can delete this group.",
        )

    conv_ids = select(Conversation.id).where(Conversation.group_id == group.id)
    db.execute(delete(Message).where(Message.conversation_id.in_(conv_ids)))
    db.execute(delete(Notification).where(Notification.group_id == group.id))
    db.execute(delete(Conversation).where(Conversation.group_id == group.id))
    db.execute(delete(Assignment).where(Assignment.group_id == group.id))
    db.execute(delete(Invitation).where(Invitation.group_id == group.id))
    db.execute(delete(GroupMember).where(GroupMember.group_id == group.id))
    db.execute(delete(Group).where(Group.id == group.id))
    db.commit()
