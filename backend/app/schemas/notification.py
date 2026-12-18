"""Pydantic schemas for Notifications and Device push token registration."""

from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.enums import DevicePlatform, NotificationType


class RegisterDeviceRequest(BaseModel):
    platform: DevicePlatform
    expo_push_token: str | None = Field(default=None, max_length=255)
    fcm_token: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def validate_at_least_one_token(self):
        if not self.expo_push_token and not self.fcm_token:
            raise ValueError("Either expo_push_token or fcm_token must be provided.")
        return self


class DeviceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    platform: DevicePlatform
    expo_push_token: str | None = None
    fcm_token: str | None = None
    is_active: bool
    last_seen_at: datetime


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    group_id: str | None = None
    type: NotificationType
    title: str
    body: str
    data: dict[str, Any]
    is_read: bool
    read_at: datetime | None = None
    created_at: datetime


class MarkAllReadOut(BaseModel):
    updated_count: int
