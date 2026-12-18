import type {
  AuthTokenResponse,
  ConversationSummary,
  GroupDetail,
  GroupSummary,
  InvitationOut,
  MaskedMessage,
  MemberSummary,
  MessagePage,
  MyAssignment,
  NotificationItem,
  ShuffleResponse,
  ShuffleValidation,
  UserProfile,
} from '../types/api';

function resolveApiBase(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '');
  if (configured) {
    return /^https?:\/\/[^/]+$/.test(configured) ? `${configured}/api/v1` : configured;
  }
  if (typeof window !== 'undefined') {
    const { hostname, port, origin } = window.location;
    if ((hostname === 'localhost' || hostname === '127.0.0.1') && port !== '8000') {
      return 'http://localhost:8000/api/v1';
    }
    return `${origin}/api/v1`;
  }
  return 'http://localhost:8000/api/v1';
}

const API_BASE = resolveApiBase();

const WS_BASE =
  (import.meta.env.VITE_WS_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') ||
  API_BASE.replace(/^http/, 'ws');

const ACCESS_KEY = 'cc_access_token';
const REFRESH_KEY = 'cc_refresh_token';
const USER_ID_KEY = 'cc_user_id';
const TAB_INIT_KEY = 'cc_tab_initialized';

function extractJwtSub(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
    const payload = JSON.parse(json) as { sub?: unknown };
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

function ensureTabSessionSeeded(): void {
  if (sessionStorage.getItem(TAB_INIT_KEY)) return;
  sessionStorage.setItem(TAB_INIT_KEY, '1');
  const access = localStorage.getItem(ACCESS_KEY);
  const refresh = localStorage.getItem(REFRESH_KEY);
  if (access && refresh) {
    sessionStorage.setItem(ACCESS_KEY, access);
    sessionStorage.setItem(REFRESH_KEY, refresh);
    const userId = localStorage.getItem(USER_ID_KEY) || extractJwtSub(access);
    if (userId) sessionStorage.setItem(USER_ID_KEY, userId);
  }
}

export const tokenStore = {
  getAccess: () => {
    ensureTabSessionSeeded();
    return sessionStorage.getItem(ACCESS_KEY);
  },
  getRefresh: () => {
    ensureTabSessionSeeded();
    return sessionStorage.getItem(REFRESH_KEY);
  },
  getUserId: () => {
    ensureTabSessionSeeded();
    return sessionStorage.getItem(USER_ID_KEY);
  },
  set: (access: string, refresh: string, userId?: string, syncGlobal = true) => {
    const resolvedUserId = userId || extractJwtSub(access);
    sessionStorage.setItem(TAB_INIT_KEY, '1');
    sessionStorage.setItem(ACCESS_KEY, access);
    sessionStorage.setItem(REFRESH_KEY, refresh);
    if (resolvedUserId) {
      sessionStorage.setItem(USER_ID_KEY, resolvedUserId);
    }

    const globalUserId = localStorage.getItem(USER_ID_KEY);
    if (syncGlobal || (resolvedUserId && globalUserId === resolvedUserId)) {
      localStorage.setItem(ACCESS_KEY, access);
      localStorage.setItem(REFRESH_KEY, refresh);
      if (resolvedUserId) {
        localStorage.setItem(USER_ID_KEY, resolvedUserId);
      }
    }
  },
  clear: () => {
    const tabRefresh = sessionStorage.getItem(REFRESH_KEY);
    sessionStorage.setItem(TAB_INIT_KEY, '1');
    sessionStorage.removeItem(ACCESS_KEY);
    sessionStorage.removeItem(REFRESH_KEY);
    sessionStorage.removeItem(USER_ID_KEY);

    if (!tabRefresh || localStorage.getItem(REFRESH_KEY) === tabRefresh) {
      localStorage.removeItem(ACCESS_KEY);
      localStorage.removeItem(REFRESH_KEY);
      localStorage.removeItem(USER_ID_KEY);
    }
  },
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function tryRefreshToken(): Promise<boolean> {
  const refresh = tokenStore.getRefresh();
  if (!refresh) return false;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) {
      tokenStore.clear();
      return false;
    }
    const data = (await res.json()) as { access_token: string; refresh_token: string };
    tokenStore.set(data.access_token, data.refresh_token, undefined, false);
    return true;
  } catch {
    return false;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  const access = tokenStore.getAccess();
  if (access) {
    headers.Authorization = `Bearer ${access}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401 && retryOn401 && tokenStore.getRefresh()) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return request<T>(path, options, false);
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const rawDetail = (parsed as { detail?: unknown } | null)?.detail;
    let message = `Request failed (${res.status})`;
    if (typeof rawDetail === 'string') {
      message = rawDetail;
    } else if (Array.isArray(rawDetail) && rawDetail.length > 0) {
      const first = rawDetail[0] as { msg?: unknown };
      message = typeof first?.msg === 'string' ? first.msg : JSON.stringify(rawDetail);
    } else if (rawDetail) {
      message = JSON.stringify(rawDetail);
    }
    throw new ApiError(res.status, message);
  }

  return parsed as T;
}

export function buildConversationWsUrl(conversationId: string): string {
  const token = tokenStore.getAccess() || '';
  return `${WS_BASE}/ws/conversations/${conversationId}?token=${encodeURIComponent(token)}`;
}

export const api = {
  // Auth
  register: (payload: { email: string; password: string; display_name: string }) =>
    request<AuthTokenResponse>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }, false),
  login: (payload: { email: string; password: string }) =>
    request<AuthTokenResponse>('/auth/login', { method: 'POST', body: JSON.stringify(payload) }, false),
  logout: (refresh_token: string) =>
    request<void>('/auth/logout', { method: 'POST', body: JSON.stringify({ refresh_token }) }),
  requestPasswordReset: (email: string) =>
    request<{ message: string; reset_token?: string | null }>(
      '/auth/password-reset/request',
      { method: 'POST', body: JSON.stringify({ email }) },
      false,
    ),
  confirmPasswordReset: (token: string, new_password: string) =>
    request<{ message: string }>(
      '/auth/password-reset/confirm',
      { method: 'POST', body: JSON.stringify({ token, new_password }) },
      false,
    ),
  getMe: () => request<UserProfile>('/auth/me'),
  updateMe: (payload: Partial<Pick<UserProfile, 'display_name' | 'avatar_url' | 'bio' | 'wishlist_notes'>>) =>
    request<UserProfile>('/auth/me', { method: 'PATCH', body: JSON.stringify(payload) }),

  // Groups
  listGroups: () => request<GroupSummary[]>('/groups'),
  createGroup: (payload: {
    name: string;
    description?: string;
    exchange_date?: string;
  }) => request<GroupDetail>('/groups', { method: 'POST', body: JSON.stringify(payload) }),
  getGroup: (groupId: string) => request<GroupDetail>(`/groups/${groupId}`),
  updateGroup: (
    groupId: string,
    payload: { name?: string; description?: string },
  ) => request<GroupDetail>(`/groups/${groupId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  listMembers: (groupId: string) => request<MemberSummary[]>(`/groups/${groupId}/members`),
  createInvitation: (groupId: string, payload: { max_uses?: number; expires_in_hours?: number } = {}) =>
    request<InvitationOut>(`/groups/${groupId}/invitations`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  joinGroup: (code: string) =>
    request<GroupDetail>('/groups/join', { method: 'POST', body: JSON.stringify({ code }) }),
  leaveGroup: (groupId: string) =>
    request<void>(`/groups/${groupId}/leave`, { method: 'DELETE' }),
  deleteGroup: (groupId: string) =>
    request<void>(`/groups/${groupId}`, { method: 'DELETE' }),

  // Assignments
  validateShuffle: (groupId: string) =>
    request<ShuffleValidation>(`/groups/${groupId}/shuffle/validate`, { method: 'POST' }),
  initiateShuffle: (groupId: string) =>
    request<ShuffleResponse>(`/groups/${groupId}/shuffle`, { method: 'POST' }),
  getMyAssignment: (groupId: string) =>
    request<MyAssignment>(`/groups/${groupId}/assignment/me`),
  resetGroup: (groupId: string, confirm_group_name: string) =>
    request<GroupDetail>(`/groups/${groupId}/reset`, {
      method: 'POST',
      body: JSON.stringify({ confirm_group_name }),
    }),

  // Anonymous Chat
  listConversations: () => request<ConversationSummary[]>('/conversations'),
  ensureConversation: (group_id: string) =>
    request<ConversationSummary>('/conversations', {
      method: 'POST',
      body: JSON.stringify({ group_id }),
    }),
  getMessages: (conversationId: string, limit = 50, offset = 0) =>
    request<MessagePage>(`/conversations/${conversationId}/messages?limit=${limit}&offset=${offset}`),
  sendMessage: (conversationId: string, body: string) =>
    request<MaskedMessage>(`/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  markConversationRead: (conversationId: string) =>
    request<{ conversation_id: string; updated_count: number }>(
      `/conversations/${conversationId}/read`,
      { method: 'POST' },
    ),

  // Notifications
  listNotifications: (unreadOnly = false) =>
    request<NotificationItem[]>(`/notifications?unread_only=${unreadOnly}`),
  markNotificationRead: (notificationId: string) =>
    request<NotificationItem>(`/notifications/${notificationId}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () =>
    request<{ updated_count: number }>('/notifications/read-all', { method: 'POST' }),
};
