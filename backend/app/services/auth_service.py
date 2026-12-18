"""Authentication, session management, and password recovery business logic."""

from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.email_validation import validate_real_email
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.user import PasswordResetToken, RefreshToken, User, utcnow
from app.schemas.auth import (
    AuthTokenResponse,
    LoginRequest,
    MessageResponse,
    PasswordResetConfirmIn,
    PasswordResetRequestIn,
    RegisterRequest,
    TokenPairResponse,
    UpdateProfileRequest,
    UserProfileOut,
)


def _ensure_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def _issue_token_pair(db: Session, user: User) -> tuple[str, str]:
    settings = get_settings()
    access_token = create_access_token(user.id)
    raw_refresh = generate_opaque_token(48)
    refresh_row = RefreshToken(
        user_id=user.id,
        token_hash=hash_token(raw_refresh),
        expires_at=utcnow() + timedelta(days=settings.refresh_token_expire_days),
    )
    db.add(refresh_row)
    db.flush()
    return access_token, raw_refresh


def register_user(db: Session, payload: RegisterRequest) -> AuthTokenResponse:
    settings = get_settings()
    try:
        normalized_email = validate_real_email(
            payload.email,
            check_dns=(settings.app_env != "test"),
            allow_example_domain=(settings.app_env == "test"),
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc

    existing = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=normalized_email,
        password_hash=hash_password(payload.password),
        display_name=payload.display_name.strip(),
    )
    db.add(user)
    db.flush()

    access_token, refresh_token = _issue_token_pair(db, user)
    db.commit()
    db.refresh(user)

    return AuthTokenResponse(
        user=UserProfileOut.model_validate(user),
        access_token=access_token,
        refresh_token=refresh_token,
    )


def login_user(db: Session, payload: LoginRequest) -> AuthTokenResponse:
    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )

    access_token, refresh_token = _issue_token_pair(db, user)
    db.commit()

    return AuthTokenResponse(
        user=UserProfileOut.model_validate(user),
        access_token=access_token,
        refresh_token=refresh_token,
    )


def refresh_session(db: Session, raw_refresh_token: str) -> TokenPairResponse:
    token_hash = hash_token(raw_refresh_token)
    token_row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
    if not token_row or token_row.revoked_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token is invalid or revoked.",
        )
    if _ensure_utc(token_row.expires_at) <= utcnow():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has expired.",
        )

    user = db.get(User, token_row.user_id)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or inactive.",
        )

    # Rotate refresh token to prevent replay attacks
    token_row.revoked_at = utcnow()
    access_token, new_refresh = _issue_token_pair(db, user)
    db.commit()

    return TokenPairResponse(access_token=access_token, refresh_token=new_refresh)


def logout_session(db: Session, raw_refresh_token: str, current_user: User) -> None:
    token_hash = hash_token(raw_refresh_token)
    token_row = db.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.user_id == current_user.id,
        )
    )
    if token_row and token_row.revoked_at is None:
        token_row.revoked_at = utcnow()
        db.commit()


def request_password_reset(db: Session, payload: PasswordResetRequestIn) -> MessageResponse:
    settings = get_settings()
    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(User).where(func.lower(User.email) == normalized_email))

    dev_token: str | None = None
    if user and user.is_active:
        raw_token = generate_opaque_token(32)
        reset_row = PasswordResetToken(
            user_id=user.id,
            token_hash=hash_token(raw_token),
            expires_at=utcnow() + timedelta(minutes=settings.password_reset_expire_minutes),
        )
        db.add(reset_row)
        db.commit()
        if settings.app_env in ("development", "test"):
            dev_token = raw_token

    # Always return a uniform response to avoid email enumeration
    return MessageResponse(
        message="If an account matches that email, password recovery instructions have been issued.",
        reset_token=dev_token,
    )


def confirm_password_reset(db: Session, payload: PasswordResetConfirmIn) -> MessageResponse:
    token_hash = hash_token(payload.token)
    reset_row = db.scalar(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
    )
    if not reset_row or reset_row.used_at is not None or _ensure_utc(reset_row.expires_at) <= utcnow():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token.",
        )

    user = db.get(User, reset_row.user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    user.password_hash = hash_password(payload.new_password)
    reset_row.used_at = utcnow()

    # Revoke all existing refresh tokens for this user after password reset
    active_tokens = db.scalars(
        select(RefreshToken).where(
            RefreshToken.user_id == user.id,
            RefreshToken.revoked_at.is_(None),
        )
    ).all()
    now = utcnow()
    for t in active_tokens:
        t.revoked_at = now

    db.commit()
    return MessageResponse(message="Password has been updated successfully.")


def update_profile(db: Session, current_user: User, payload: UpdateProfileRequest) -> UserProfileOut:
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(current_user, field, value)
    db.commit()
    db.refresh(current_user)
    return UserProfileOut.model_validate(current_user)
