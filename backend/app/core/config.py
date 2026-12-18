"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_database_url(url: str) -> str:
    """Ensure PostgreSQL URLs from Render/Heroku use the psycopg v3 SQLAlchemy dialect."""
    trimmed = url.strip()
    if trimmed.startswith("postgres://"):
        return trimmed.replace("postgres://", "postgresql+psycopg://", 1)
    if trimmed.startswith("postgresql://"):
        return trimmed.replace("postgresql://", "postgresql+psycopg://", 1)
    return trimmed


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Chrisma Christi API"
    app_env: str = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/chrisma_christi"

    jwt_secret_key: str = "dev-only-change-me-in-production-use-64-byte-secret"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 14
    password_reset_expire_minutes: int = 30

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8081,exp://localhost:8081"
    cors_origin_regex: str = ""
    serve_web_dist: bool = False
    web_dist_dir: str = ""

    rate_limit_per_minute: int = 120
    auth_rate_limit_per_minute: int = 20

    firebase_credentials_path: str = ""
    expo_access_token: str = ""
    app_invite_base_url: str = "https://chrismachristi.app/join"

    @property
    def normalized_database_url(self) -> str:
        return normalize_database_url(self.database_url)

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
