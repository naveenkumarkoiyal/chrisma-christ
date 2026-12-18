"""Group management and invitation REST endpoints."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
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
from app.services import group_service

router = APIRouter(prefix="/groups", tags=["Groups"])


@router.post("", response_model=GroupDetailOut, status_code=status.HTTP_201_CREATED)
def create_group(
    payload: CreateGroupRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return group_service.create_group(db, current_user, payload)


@router.get("", response_model=list[GroupSummaryOut])
def list_groups(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return group_service.list_user_groups(db, current_user)


@router.post("/join", response_model=GroupDetailOut)
def join_group(
    payload: JoinGroupRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return group_service.join_group_by_code(db, current_user, payload)


@router.get("/{group_id}", response_model=GroupDetailOut)
def get_group(
    group_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return group_service.get_group_detail(db, group_id, current_user)


@router.patch("/{group_id}", response_model=GroupDetailOut)
def update_group(
    group_id: str,
    payload: UpdateGroupRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return group_service.update_group(db, group_id, current_user, payload)


@router.get("/{group_id}/members", response_model=list[MemberSummaryOut])
def list_members(
    group_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return group_service.list_group_members(db, group_id, current_user)


@router.post(
    "/{group_id}/invitations",
    response_model=InvitationOut,
    status_code=status.HTTP_201_CREATED,
)
def generate_invitation(
    group_id: str,
    payload: CreateInvitationRequest = CreateInvitationRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return group_service.create_invitation(db, group_id, current_user, payload)


@router.delete("/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_group(
    group_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    group_service.delete_group(db, group_id, current_user)


@router.delete("/{group_id}/leave", status_code=status.HTTP_204_NO_CONTENT)
def leave_group(
    group_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    group_service.leave_group(db, group_id, current_user)
