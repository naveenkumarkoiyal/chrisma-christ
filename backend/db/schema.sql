-- ============================================================================
-- Chrisma Christi — PostgreSQL Database Schema (Phase 1)
-- Tagline: Keep the Giver a Mystery
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
CREATE TYPE group_status AS ENUM ('OPEN', 'SHUFFLING', 'LOCKED');
CREATE TYPE member_role AS ENUM ('OWNER', 'MEMBER');
CREATE TYPE sender_role AS ENUM ('SANTA', 'RECIPIENT');
CREATE TYPE message_status AS ENUM ('SENT', 'DELIVERED', 'READ');
CREATE TYPE notification_type AS ENUM (
    'GROUP_INVITE',
    'MEMBER_JOINED',
    'SHUFFLE_COMPLETED',
    'NEW_SECRET_MESSAGE',
    'GROUP_RESET'
);
CREATE TYPE device_platform AS ENUM ('IOS', 'ANDROID');

-- ----------------------------------------------------------------------------
-- 1. users
-- ----------------------------------------------------------------------------
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    display_name    VARCHAR(100) NOT NULL,
    avatar_url      TEXT,
    bio             TEXT,
    wishlist_notes  TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_users_email UNIQUE (email)
);

CREATE INDEX idx_users_email_lower ON users (LOWER(email));

-- ----------------------------------------------------------------------------
-- Session & Password Recovery Support Tables
-- ----------------------------------------------------------------------------
CREATE TABLE refresh_tokens (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash      VARCHAR(255) NOT NULL UNIQUE,
    expires_at      TIMESTAMPTZ NOT NULL,
    revoked_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens (user_id);

CREATE TABLE password_reset_tokens (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash      VARCHAR(255) NOT NULL UNIQUE,
    expires_at      TIMESTAMPTZ NOT NULL,
    used_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_password_reset_tokens_user_id ON password_reset_tokens (user_id);

-- ----------------------------------------------------------------------------
-- 2. groups
-- ----------------------------------------------------------------------------
CREATE TABLE groups (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(120) NOT NULL,
    description     TEXT,
    owner_id        UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status          group_status NOT NULL DEFAULT 'OPEN',
    is_locked       BOOLEAN NOT NULL DEFAULT FALSE,
    budget_limit    NUMERIC(10, 2),
    currency        VARCHAR(10) NOT NULL DEFAULT 'INR',
    exchange_date   TIMESTAMPTZ,
    shuffled_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_groups_lock_consistency CHECK (
        (status = 'LOCKED' AND is_locked = TRUE) OR
        (status <> 'LOCKED' AND is_locked = FALSE)
    )
);

CREATE INDEX idx_groups_owner_id ON groups (owner_id);
CREATE INDEX idx_groups_status ON groups (status);

-- ----------------------------------------------------------------------------
-- 3. group_members
-- ----------------------------------------------------------------------------
CREATE TABLE group_members (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id        UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role            member_role NOT NULL DEFAULT 'MEMBER',
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_group_members_group_user UNIQUE (group_id, user_id)
);

CREATE INDEX idx_group_members_group_id ON group_members (group_id);
CREATE INDEX idx_group_members_user_id ON group_members (user_id);

-- ----------------------------------------------------------------------------
-- 4. invitations
-- ----------------------------------------------------------------------------
CREATE TABLE invitations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id        UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    created_by      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code            VARCHAR(16) NOT NULL,
    max_uses        INTEGER,
    use_count       INTEGER NOT NULL DEFAULT 0,
    expires_at      TIMESTAMPTZ,
    is_revoked      BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_invitations_code UNIQUE (code),
    CONSTRAINT ck_invitations_use_count CHECK (use_count >= 0),
    CONSTRAINT ck_invitations_max_uses CHECK (max_uses IS NULL OR max_uses > 0)
);

CREATE INDEX idx_invitations_group_id ON invitations (group_id);
CREATE INDEX idx_invitations_code ON invitations (code);

-- ----------------------------------------------------------------------------
-- 5. assignments (CRITICAL PRIVACY TABLE)
-- Enforces bijection / derangement at the database level:
--   - Nobody can be assigned to themselves (giver_id <> recipient_id)
--   - Each user gives to exactly one recipient per group
--   - Each user receives from exactly one Secret Santa per group
-- ----------------------------------------------------------------------------
CREATE TABLE assignments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id        UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    giver_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    revealed_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_assignments_no_self_assign CHECK (giver_id <> recipient_id),
    CONSTRAINT uq_assignments_group_giver UNIQUE (group_id, giver_id),
    CONSTRAINT uq_assignments_group_recipient UNIQUE (group_id, recipient_id)
);

CREATE INDEX idx_assignments_group_giver ON assignments (group_id, giver_id);
CREATE INDEX idx_assignments_group_recipient ON assignments (group_id, recipient_id);

-- ----------------------------------------------------------------------------
-- 6. conversations
-- One private anonymous channel per (giver -> recipient) assignment.
-- ----------------------------------------------------------------------------
CREATE TABLE conversations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id        UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    assignment_id   UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    santa_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_conversations_assignment UNIQUE (assignment_id),
    CONSTRAINT ck_conversations_distinct_users CHECK (santa_id <> recipient_id)
);

CREATE INDEX idx_conversations_group_id ON conversations (group_id);
CREATE INDEX idx_conversations_santa_id ON conversations (santa_id);
CREATE INDEX idx_conversations_recipient_id ON conversations (recipient_id);

-- ----------------------------------------------------------------------------
-- 7. messages
-- sender_id is stored internally for authorization & audit ONLY.
-- API serializers MUST NEVER return sender_id to clients.
-- ----------------------------------------------------------------------------
CREATE TABLE messages (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sender_role     sender_role NOT NULL,
    body            TEXT NOT NULL,
    status          message_status NOT NULL DEFAULT 'SENT',
    delivered_at    TIMESTAMPTZ,
    read_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_messages_non_empty_body CHECK (LENGTH(TRIM(body)) > 0)
);

CREATE INDEX idx_messages_conversation_created ON messages (conversation_id, created_at DESC);
CREATE INDEX idx_messages_unread ON messages (conversation_id, sender_role, read_at)
    WHERE read_at IS NULL;

-- ----------------------------------------------------------------------------
-- 8. notifications
-- Payload MUST NEVER contain Secret Santa identity fields.
-- ----------------------------------------------------------------------------
CREATE TABLE notifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    group_id        UUID REFERENCES groups(id) ON DELETE CASCADE,
    type            notification_type NOT NULL,
    title           VARCHAR(160) NOT NULL,
    body            TEXT NOT NULL,
    data            JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_read         BOOLEAN NOT NULL DEFAULT FALSE,
    read_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_created ON notifications (user_id, created_at DESC);
CREATE INDEX idx_notifications_user_unread ON notifications (user_id, is_read)
    WHERE is_read = FALSE;

-- ----------------------------------------------------------------------------
-- 9. devices
-- Push notification tokens for FCM / Expo Push.
-- ----------------------------------------------------------------------------
CREATE TABLE devices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    platform        device_platform NOT NULL,
    expo_push_token VARCHAR(255),
    fcm_token       VARCHAR(255),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    last_seen_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_devices_has_token CHECK (
        expo_push_token IS NOT NULL OR fcm_token IS NOT NULL
    )
);

CREATE UNIQUE INDEX uq_devices_expo_token ON devices (expo_push_token)
    WHERE expo_push_token IS NOT NULL;
CREATE UNIQUE INDEX uq_devices_fcm_token ON devices (fcm_token)
    WHERE fcm_token IS NOT NULL;
CREATE INDEX idx_devices_user_id ON devices (user_id);
