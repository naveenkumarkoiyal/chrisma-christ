"""API v1 router aggregating all REST and WebSocket feature routers."""

from fastapi import APIRouter

from app.api.v1 import assignments, auth, chat, groups, notifications
from app.ws import chat_ws

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(groups.router)
api_router.include_router(assignments.router)
api_router.include_router(chat.router)
api_router.include_router(notifications.router)
api_router.include_router(chat_ws.router)
