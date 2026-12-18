"""Chrisma Christi FastAPI application entrypoint."""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.rate_limit import RateLimitMiddleware


def _resolve_web_dist_dir(configured_dir: str) -> Path | None:
    file_path = Path(__file__).resolve()
    backend_root = file_path.parents[1]
    repo_root = file_path.parents[2]
    candidates = []
    if configured_dir:
        candidates.append(Path(configured_dir))
    candidates.extend([backend_root / "web_dist", repo_root / "web" / "dist"])
    for path in candidates:
        resolved = path.resolve()
        if (resolved / "index.html").is_file():
            return resolved
    return None


def create_app(*, enable_rate_limit: bool = True) -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        description="Chrisma Christi — Keep the Giver a Mystery. Anonymous Secret Santa API.",
        version="1.0.0",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_origin_regex=settings.cors_origin_regex or None,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(RateLimitMiddleware, enabled=enable_rate_limit)

    @app.api_route("/health", methods=["GET", "HEAD"], tags=["Health"])
    def health_check():
        return {"status": "ok", "service": settings.app_name}

    app.include_router(api_router, prefix=settings.api_v1_prefix)

    bundled_web_dist = (Path(__file__).resolve().parents[1] / "web_dist" / "index.html").is_file()
    if settings.serve_web_dist or bundled_web_dist:
        dist_dir = _resolve_web_dist_dir(settings.web_dist_dir)
        if dist_dir is not None:
            @app.get("/{full_path:path}", include_in_schema=False)
            def serve_spa(full_path: str):
                if full_path.startswith(("api/", "docs", "redoc", "openapi.json", "health")):
                    raise HTTPException(status_code=404, detail="Not found")
                if full_path:
                    candidate = (dist_dir / full_path).resolve()
                    if candidate.is_relative_to(dist_dir) and candidate.is_file():
                        return FileResponse(candidate)
                return FileResponse(dist_dir / "index.html")

    return app


app = create_app()
