# Stage 1: Build the React + Vite frontend
FROM node:20-alpine AS web-builder
WORKDIR /web

COPY web/package.json web/package-lock.json ./
RUN npm ci

COPY web/ ./
RUN npm run build

# Stage 2: FastAPI backend + built SPA static bundle
FROM python:3.11-slim
WORKDIR /app

ENV PYTHONUNBUFFERED=1 \
    SERVE_WEB_DIST=true

COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./
COPY --from=web-builder /web/dist ./web_dist

EXPOSE 10000

CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-10000} --proxy-headers --forwarded-allow-ips='*'"]
