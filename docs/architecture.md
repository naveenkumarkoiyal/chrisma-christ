# Chrisma Christi — System Architecture (Phase 1)

**Tagline:** Keep the Giver a Mystery.

## 1. High-Level Architecture

Chrisma Christi separates the cross-platform mobile client (React Native + Expo + TypeScript) from the backend API and real-time messaging server (FastAPI + PostgreSQL + WebSockets), enforcing all privacy, authorization, and derangement invariants strictly on the server.

- **Mobile Client (`mobile/`)**: React Native (Expo, TypeScript) targeting Android and iOS. Uses React Navigation for the 16-screen flow, a unified Christmas theme system (NativeWind / design tokens), REST over HTTPS for state mutations, WebSockets (`wss://`) for real-time anonymous chat, and Expo Notifications + FCM for push delivery.
- **API & Real-Time Gateway (`backend/`)**: FastAPI application with Pydantic v2 validation, dependency-injected JWT auth, sliding-window rate limiting, and a WebSocket ConnectionManager keyed by `(conversation_id, user_id)`.
- **Persistence Layer (PostgreSQL)**: Normalized relational schema managed via SQLAlchemy 2.0 and Alembic migrations, with database-level `CHECK` and `UNIQUE` constraints guaranteeing bijection/derangement integrity and preventing duplicate shuffles.
- **Notification Dispatch**: Firebase Cloud Messaging (Android/iOS) and Expo Push Service, with payload scrubbing to ensure Secret Santa identities never leak into notification titles, bodies, or metadata.

## 2. Privacy & Mystery Identity Boundary

The backend enforces a strict **two-view projection** for every assignment and conversation:

1. **Assignment Isolation**:
   - No endpoint exists to list all assignments for a group—not even for the group owner.
   - `GET /api/v1/groups/{group_id}/assignment/me` queries strictly `WHERE group_id = :gid AND giver_id = :current_user_id`.
2. **Anonymous Chat Masking**:
   - Every `assignment` creates one `conversation` linking `santa_id` (giver) and `recipient_id`.
   - When `current_user.id == santa_id`:
     - Counterparty is serialized with the recipient's real `display_name`, `avatar_url`, and `wishlist_notes`.
     - Own messages return `sender_role = "SANTA"`, `is_mine = true`, `sender_display_name = "You (Secret Santa)"`.
   - When `current_user.id == recipient_id`:
     - Counterparty is serialized as `{"display_name": "Your Secret Santa", "avatar_url": null, "role": "SANTA"}`.
     - Incoming messages from Santa return `sender_role = "SANTA"`, `sender_display_name = "Your Secret Santa"`, `is_mine = false`, and **never include `sender_id`**.
   - Any third user attempting to access the conversation or WebSocket receives `403 Forbidden` (IDOR prevention).

## 3. Atomic Shuffle & Concurrency Control

1. Client calls `POST /api/v1/groups/{group_id}/shuffle`.
2. Backend opens an ACID transaction and executes `SELECT * FROM groups WHERE id = :group_id FOR UPDATE`.
3. Verifies caller is a member of `group_id`.
4. Verifies `group.status == 'OPEN'` and `group.is_locked == False` (otherwise returns `409 Conflict`).
5. Fetches all `group_members` for `group_id` and verifies `count >= 3` (otherwise returns `422 Unprocessable Entity`).
6. Runs a cryptographically secure derangement algorithm using Python's `secrets.randbelow()` (Sattolo's cycle or rejection-sampled Fisher-Yates) and asserts:
   - `len(assignments) == n`
   - `all(giver != recipient)`
   - `set(givers) == set(recipients) == set(members)`
7. Inserts all `assignments` and matching `conversations`, updates `groups.status = 'LOCKED'`, `groups.is_locked = True`, `groups.shuffled_at = NOW()`, and commits atomically.
8. Dispatches anonymous `SHUFFLE_COMPLETED` notifications to all members.
