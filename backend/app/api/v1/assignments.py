"""Secret Assignment Engine REST endpoints.

PRIVACY INVARIANT: No endpoint exposes all assignments for a group.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.assignment import (
    GroupResetRequest,
    MyAssignmentOut,
    ShuffleResponseOut,
    ShuffleValidationOut,
)
from app.schemas.group import GroupDetailOut
from app.services import assignment_service

router = APIRouter(prefix="/groups/{group_id}", tags=["Assignments"])


@router.post("/shuffle/validate", response_model=ShuffleValidationOut)
def validate_shuffle(
    group_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return assignment_service.validate_shuffle_readiness(db, group_id, current_user)


@router.post("/shuffle", response_model=ShuffleResponseOut)
def initiate_shuffle(
    group_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return assignment_service.initiate_shuffle(db, group_id, current_user)


@router.get("/assignment/me", response_model=MyAssignmentOut)
def get_my_assignment(
    group_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return assignment_service.get_my_assignment(db, group_id, current_user)


@router.post("/reset", response_model=GroupDetailOut)
def reset_group(
    group_id: str,
    payload: GroupResetRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return assignment_service.reset_group_assignments(db, group_id, current_user, payload)
