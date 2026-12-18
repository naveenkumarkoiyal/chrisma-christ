"""Notification center and privacy-scrubbed FCM / Expo push dispatch service."""

import logging
from typing import Any

from fastapi import HTTPException, status
import httpx
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.enums import NotificationType
from app.models.notification import Device, Notification
from app.models.user import User, utcnow
from app.schemas.notification import (
    DeviceOut,
    MarkAllReadOut,
    NotificationOut,
    RegisterDeviceRequest,
)

logger = logging.getLogger(__name__)

# Fields strictly forbidden from ever appearing in notification payloads
FORBIDDEN_IDENTITY_KEYS = frozenset(
    {
        "sender_id",
        "santa_id",
        "giver_id",
        "sender_email",
        "sender_name",
        "sender_avatar",
        "santa_name",
        "santa_email",
        "giver_name",
    }
)


def scrub_notification_data(data: dict[str, Any] | None) -> dict[str, Any]:
    """Remove any identity-leaking keys before storing or dispatching push notifications."""
    if not data:
        return {}
    return {k: v for k, v in data.items() if k.lower() not in FORBIDDEN_IDENTITY_KEYS}


def register_device(db: Session, current_user: User, payload: RegisterDeviceRequest) -> DeviceOut:
    existing = None
    if payload.expo_push_token:
        existing = db.scalar(
            select(Device).where(Device.expo_push_token == payload.expo_push_token)
        )
    if not existing and payload.fcm_token:
        existing = db.scalar(select(Device).where(Device.fcm_token == payload.fcm_token))

    now = utcnow()
    if existing:
        existing.user_id = current_user.id
        existing.platform = payload.platform
        if payload.expo_push_token:
            existing.expo_push_token = payload.expo_push_token
        if payload.fcm_token:
            existing.fcm_token = payload.fcm_token
        existing.is_active = True
        existing.last_seen_at = now
        db.commit()
        db.refresh(existing)
        return DeviceOut.model_validate(existing)

    device = Device(
        user_id=current_user.id,
        platform=payload.platform,
        expo_push_token=payload.expo_push_token,
        fcm_token=payload.fcm_token,
        is_active=True,
        last_seen_at=now,
    )
    db.add(device)
    db.commit()
    db.refresh(device)
    return DeviceOut.model_validate(device)


def unregister_device(db: Session, current_user: User, device_id: str) -> None:
    device = db.scalar(
        select(Device).where(Device.id == device_id, Device.user_id == current_user.id)
    )
    if not device:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found.")
    db.delete(device)
    db.commit()


def create_and_dispatch_notification(
    db: Session,
    *,
    user_id: str,
    group_id: str | None,
    notif_type: NotificationType,
    title: str,
    body: str,
    data: dict[str, Any] | None = None,
    commit: bool = True,
) -> Notification:
    """Persist an in-app notification and dispatch anonymized push notifications."""
    safe_data = scrub_notification_data(data)
    notif = Notification(
        user_id=user_id,
        group_id=group_id,
        type=notif_type,
        title=title,
        body=body,
        data=safe_data,
    )
    db.add(notif)
    if commit:
        db.commit()
        db.refresh(notif)
    else:
        db.flush()

    _dispatch_to_registered_devices(db, user_id=user_id, title=title, body=body, data=safe_data)
    return notif


def _dispatch_to_registered_devices(
    db: Session, *, user_id: str, title: str, body: str, data: dict[str, Any]
) -> None:
    """Best-effort Expo Push / FCM dispatch. Never blocks core messaging on transport errors."""
    settings = get_settings()
    if settings.app_env == "test":
        return

    devices = db.scalars(
        select(Device).where(Device.user_id == user_id, Device.is_active.is_(True))
    ).all()
    if not devices:
        return

    expo_tokens = [d.expo_push_token for d in devices if d.expo_push_token]
    if expo_tokens:
        headers = {"Content-Type": "application/json"}
        if settings.expo_access_token:
            headers["Authorization"] = f"Bearer {settings.expo_access_token}"
        messages = [
            {"to": token, "title": title, "body": body, "data": data, "sound": "default"}
            for token in expo_tokens
        ]
        try:
            with httpx.Client(timeout=5.0) as client:
                client.post("https://exp.host/--/api/v2/push/send", json=messages, headers=headers)
        except Exception as exc:  # pragma: no cover - network fallback
            logger.warning("Expo push dispatch failed: %s", exc)


def list_notifications(
    db: Session,
    current_user: User,
    *,
    unread_only: bool = False,
    limit: int = 50,
    offset: int = 0,
) -> list[NotificationOut]:
    stmt = select(Notification).where(Notification.user_id == current_user.id)
    if unread_only:
        stmt = stmt.where(Notification.is_read.is_(False))
    stmt = stmt.order_by(Notification.created_at.desc()).limit(min(limit, 100)).offset(offset)
    rows = db.scalars(stmt).all()
    return [NotificationOut.model_validate(r) for r in rows]


def mark_notification_read(
    db: Session, current_user: User, notification_id: str
) -> NotificationOut:
    notif = db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == current_user.id,
        )
    )
    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    if not notif.is_read:
        notif.is_read = True
        notif.read_at = utcnow()
        db.commit()
        db.refresh(notif)
    return NotificationOut.model_validate(notif)


def mark_all_notifications_read(db: Session, current_user: User) -> MarkAllReadOut:
    now = utcnow()
    res = db.execute(
        update(Notification)
        .where(Notification.user_id == current_user.id, Notification.is_read.is_(False))
        .values(is_read=True, read_at=now)
    )
    db.commit()
    return MarkAllReadOut(updated_count=res.rowcount or 0)
