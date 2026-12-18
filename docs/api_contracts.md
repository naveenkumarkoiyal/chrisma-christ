# Chrisma Christi — API Contracts (Phase 1)

Base URL: `/api/v1`  
Auth Header: `Authorization: Bearer <access_token>`

## 1. Authentication (`/auth`)
- `POST /auth/register` — Register user (`email`, `password`, `display_name`) -> `201 { user, access_token, refresh_token }`
- `POST /auth/login` — Authenticate (`email`, `password`) -> `200 { user, access_token, refresh_token }`
- `POST /auth/refresh` — Rotate access/refresh tokens (`refresh_token`) -> `200 { access_token, refresh_token }`
- `POST /auth/logout` — Revoke refresh token -> `204`
- `POST /auth/password-reset/request` — Request recovery token (`email`) -> `202 { message }`
- `POST /auth/password-reset/confirm` — Reset password (`token`, `new_password`) -> `200 { message }`
- `GET /auth/me` — Fetch authenticated user profile -> `200 UserProfile`
- `PATCH /auth/me` — Update `display_name`, `avatar_url`, `bio`, `wishlist_notes` -> `200 UserProfile`

## 2. Groups & Invitations (`/groups`)
- `POST /groups` — Create group (`name`, `description`, `budget_limit`, `currency`, `exchange_date`) -> `201 GroupDetail`
- `GET /groups` — List groups the current user belongs to -> `200 GroupSummary[]`
- `GET /groups/{group_id}` — Group details & status (members only) -> `200 GroupDetail`
- `PATCH /groups/{group_id}` — Update group settings (owner only, while OPEN or metadata-only) -> `200 GroupDetail`
- `GET /groups/{group_id}/members` — List group participants (members only) -> `200 MemberSummary[]`
- `POST /groups/{group_id}/invitations` — Generate unique invite code & deep link (members only) -> `201 InvitationOut`
- `POST /groups/join` — Join group via invite `code` (blocked if group is LOCKED) -> `200 GroupDetail`
- `DELETE /groups/{group_id}/leave` — Leave group (blocked if group is LOCKED or sole owner) -> `204`

## 3. Secret Assignment Engine (`/groups/{group_id}/...`)
- `POST /groups/{group_id}/shuffle/validate` — Check readiness (`member_count >= 3`, `status == OPEN`) -> `200 { can_shuffle, member_count, reason }`
- `POST /groups/{group_id}/shuffle` — Atomically generate locked derangement (any authorized member; `409` if already locked) -> `200 { group_id, status: "LOCKED", shuffled_at }` (NEVER returns assignment list)
- `GET /groups/{group_id}/assignment/me` — Retrieve ONLY the authenticated user's assigned recipient + `conversation_id` -> `200 MyAssignmentOut`
- `POST /groups/{group_id}/reset` — Reset assignments & conversations back to `OPEN` (owner only, requires `confirm_group_name`) -> `200 GroupDetail`

## 4. Anonymous Chat (`/conversations` & WebSocket)
- `GET /conversations` — List user's active anonymous conversations (both as Santa and as Recipient, properly masked) -> `200 ConversationSummary[]`
- `POST /conversations` — Ensure/fetch conversation for a user's assignment in a group (`group_id`) -> `200 ConversationDetail`
- `GET /conversations/{conversation_id}/messages` — Paginated history (`cursor`, `limit`) with strict identity masking -> `200 MessagePage`
- `POST /conversations/{conversation_id}/messages` — Send message via REST fallback (`body`) -> `201 MaskedMessageOut`
- `POST /conversations/{conversation_id}/read` — Mark unread counterparty messages as `READ` -> `200 { updated_count }`
- `WS /ws/conversations/{conversation_id}?token=<jwt>` — Real-time bidirectional messaging:
  - Client -> Server: `{"type": "message.send", "body": "..."}`, `{"type": "message.read", "message_ids": [...]}`
  - Server -> Client: `{"type": "message.new", "message": MaskedMessageOut}`, `{"type": "message.status", "message_id": "...", "status": "DELIVERED"|"READ"}`

## 5. Notifications & Devices (`/notifications`, `/devices`)
- `POST /devices` — Register/update FCM or Expo push token -> `201 DeviceOut`
- `DELETE /devices/{device_id}` — Unregister device on logout -> `204`
- `GET /notifications` — List user's notifications (`unread_only`, `limit`, `offset`) -> `200 NotificationOut[]`
- `PATCH /notifications/{notification_id}/read` — Mark notification as read -> `200 NotificationOut`
- `POST /notifications/read-all` — Mark all notifications as read -> `200 { updated_count }`
