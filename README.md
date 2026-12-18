# Chrisma Christi — Keep the Giver a Mystery

Responsive cross-platform Christmas Secret Santa web application (PWA) with a FastAPI + PostgreSQL + WebSockets backend.

## Architecture
- `web/` — Responsive React + TypeScript + Tailwind CSS Progressive Web App (installable on Android, iOS, and Desktop; configured for **GitHub Pages**).
- `backend/` — Python FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL + JWT + WebSockets backend enforcing all derangement, concurrency, and Mystery Identity privacy rules.
- `.github/workflows/deploy-pages.yml` — Automatic build & deploy of `web/` to GitHub Pages on push to `main`.
- `.github/workflows/backend-tests.yml` — Automated backend pytest suite on push/PR.

## Local Development

### 1. Run Backend
```bash
cd backend
cp .env.example .env
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```
Run backend tests:
```bash
PYTHONPATH=. pytest -v
```

### 2. Run Responsive Web App
```bash
cd web
cp .env.example .env
npm install
npm run dev
```

## Hosting on Render (Full Stack Blueprint)
1. Push this repository to GitHub (or GitLab).
2. In the [Render Dashboard](https://dashboard.render.com/), click **New + → Blueprint** and select this repository.
3. Render reads `render.yaml` and automatically provisions:
   - A managed PostgreSQL database (`chrisma-christi-db`)
   - A Docker web service (`chrisma-christi`) built from the root `Dockerfile` that runs `alembic upgrade head`, serves the built React PWA from `/`, and serves the FastAPI + WebSocket API at `/api/v1`.
4. Click **Apply** to deploy.

## Hosting on GitHub Pages (Frontend Only)
1. Push this repository to GitHub on branch `main`.
2. Deploy `backend/` (using `backend/Dockerfile`) to Render, Railway, Fly.io, or any HTTPS host with PostgreSQL, and set `CORS_ORIGINS="https://<your-username>.github.io"` in the backend environment.
3. In your GitHub repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. In **Settings → Secrets and variables → Actions → Variables**, add:
   - `VITE_API_BASE_URL` = `https://<your-backend-domain>/api/v1`
   - `VITE_WS_BASE_URL` = `wss://<your-backend-domain>/api/v1`
5. Push to `main` (or trigger **Deploy Chrisma Christi Web to GitHub Pages** manually). Your live app will be available at `https://<your-username>.github.io/<repo-name>/`.
