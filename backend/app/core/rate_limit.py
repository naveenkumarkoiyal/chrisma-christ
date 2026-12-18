"""In-memory sliding-window rate limiter middleware (swappable for Redis in multi-node prod)."""

from collections import defaultdict, deque
import time
from fastapi import Request, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import get_settings


class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, enabled: bool = True):
        super().__init__(app)
        self.enabled = enabled
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next):
        if not self.enabled or request.url.path in ("/health", "/docs", "/openapi.json"):
            return await call_next(request)

        settings = get_settings()
        is_auth = request.url.path.startswith(f"{settings.api_v1_prefix}/auth/")
        limit = settings.auth_rate_limit_per_minute if is_auth else settings.rate_limit_per_minute

        client_ip = request.client.host if request.client else "unknown"
        bucket_key = f"{client_ip}:{'auth' if is_auth else 'api'}"

        now = time.monotonic()
        window_start = now - 60.0
        bucket = self._hits[bucket_key]
        while bucket and bucket[0] < window_start:
            bucket.popleft()

        if len(bucket) >= limit:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": "Rate limit exceeded. Please try again shortly."},
            )

        bucket.append(now)
        return await call_next(request)
