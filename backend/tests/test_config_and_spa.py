"""Tests for Render database URL normalization and single-service SPA serving."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import get_settings, normalize_database_url
from app.main import _resolve_web_dist_dir, create_app


def test_normalize_database_url_variants():
    assert (
        normalize_database_url("postgres://user:pass@host:5432/db")
        == "postgresql+psycopg://user:pass@host:5432/db"
    )
    assert (
        normalize_database_url("postgresql://user:pass@host:5432/db")
        == "postgresql+psycopg://user:pass@host:5432/db"
    )
    assert (
        normalize_database_url("postgresql+psycopg://user:pass@host:5432/db")
        == "postgresql+psycopg://user:pass@host:5432/db"
    )
    assert normalize_database_url("sqlite:///./chrisma_christi.db") == "sqlite:///./chrisma_christi.db"


def test_serve_web_dist_serves_index_and_preserves_api_routes(tmp_path, monkeypatch):
    (tmp_path / "index.html").write_text("<html><body>Chrisma Christi</body></html>", encoding="utf-8")
    assets = tmp_path / "assets"
    assets.mkdir()
    (assets / "app.js").write_text("console.log('ok');", encoding="utf-8")

    monkeypatch.setenv("SERVE_WEB_DIST", "true")
    monkeypatch.setenv("WEB_DIST_DIR", str(tmp_path))
    get_settings.cache_clear()
    try:
        app = create_app(enable_rate_limit=False)
        with TestClient(app) as client:
            root = client.get("/")
            assert root.status_code == 200
            assert "Chrisma Christi" in root.text

            asset = client.get("/assets/app.js")
            assert asset.status_code == 200
            assert "console.log('ok')" in asset.text

            health = client.get("/health")
            assert health.status_code == 200
            assert health.json()["status"] == "ok"

            head_health = client.head("/health")
            assert head_health.status_code == 200

            missing_api = client.get("/api/v1/does-not-exist")
            assert missing_api.status_code == 404
    finally:
        get_settings.cache_clear()


def test_resolve_web_dist_dir_matches_docker_layout(tmp_path, monkeypatch):
    fake_main = tmp_path / "app" / "main.py"
    fake_main.parent.mkdir(parents=True)
    fake_main.write_text("", encoding="utf-8")
    web_dist = tmp_path / "web_dist"
    web_dist.mkdir()
    (web_dist / "index.html").write_text("<html></html>", encoding="utf-8")

    import app.main as main_mod

    monkeypatch.setattr(main_mod, "__file__", str(fake_main))
    assert _resolve_web_dist_dir("") == web_dist.resolve()
