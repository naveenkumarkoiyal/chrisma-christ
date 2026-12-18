import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, LogOut, Save } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { AppShell } from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';
import type { NotificationItem } from '../types/api';

/* Screen 14: User Profile */
export const UserProfilePage: React.FC = () => {
  const { user, refreshProfile, logout } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [wishlist, setWishlist] = useState(user?.wishlist_notes || '');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDisplayName(user?.display_name || '');
    setBio(user?.bio || '');
    setWishlist(user?.wishlist_notes || '');
  }, [user?.id, user?.display_name, user?.bio, user?.wishlist_notes]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api.updateMe({ display_name: displayName, bio, wishlist_notes: wishlist });
      await refreshProfile();
      setNotice('Profile and wishlist saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save profile.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/welcome', { replace: true });
  };

  return (
    <AppShell title="Your Profile">
      <div className="mx-auto max-w-lg space-y-5">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-3xl border border-ivory-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-pine-900 font-serif text-xl font-bold text-gold-400">
              {(user?.display_name || 'U').slice(0, 1).toUpperCase()}
            </div>
            <div>
              <div className="font-serif text-lg font-bold">{user?.display_name}</div>
              <div className="text-xs text-pine-900/65">{user?.email}</div>
            </div>
          </div>

          {error && <div className="rounded-xl bg-crimson-100 p-3 text-xs text-crimson-700">{error}</div>}
          {notice && <div className="rounded-xl bg-pine-100 p-3 text-xs text-pine-900">{notice}</div>}

          <div>
            <label className="block text-xs font-semibold text-pine-900">Display Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-ivory-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-pine-900">Short Bio</label>
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A quick note about you"
              className="mt-1 w-full rounded-xl border border-ivory-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-pine-900">
              Secret Santa Wishlist Hints
            </label>
            <textarea
              rows={3}
              value={wishlist}
              onChange={(e) => setWishlist(e.target.value)}
              placeholder="Favorite books, coffee, colors, hobbies..."
              className="mt-1 w-full rounded-xl border border-ivory-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-pine-900 py-3 text-sm font-semibold text-gold-400 hover:bg-pine-800"
          >
            <Save className="h-4 w-4" /> {busy ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-crimson-500/30 bg-white py-3 text-sm font-semibold text-crimson-700 hover:bg-crimson-100/50"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>
    </AppShell>
  );
};

/* Screen 16: Notification Center */
export const NotificationCenterPage: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api
      .listNotifications(false)
      .then(setItems)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const markAll = async () => {
    await api.markAllNotificationsRead();
    load();
  };

  const handleOpen = async (n: NotificationItem) => {
    if (!n.is_read) {
      await api.markNotificationRead(n.id);
    }
    if (n.data?.conversation_id) {
      navigate(`/chats/${n.data.conversation_id}`);
    } else if (n.group_id) {
      navigate(`/groups/${n.group_id}`);
    } else {
      load();
    }
  };

  return (
    <AppShell title="Notification Center">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs font-semibold text-pine-900/70">
          {items.filter((i) => !i.is_read).length} unread
        </span>
        {items.some((i) => !i.is_read) && (
          <button
            type="button"
            onClick={() => void markAll()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pine-100 px-3 py-1.5 text-xs font-semibold text-pine-900"
          >
            <CheckCheck className="h-3.5 w-3.5" /> Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-pine-900/60">Loading notifications...</p>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-pine-800/25 bg-white p-8 text-center">
          <Bell className="mx-auto h-10 w-10 text-gold-500" />
          <p className="mt-3 font-serif text-lg font-bold">All caught up</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => void handleOpen(n)}
              className={`flex w-full items-start justify-between rounded-2xl border p-4 text-left transition ${
                n.is_read
                  ? 'border-ivory-200 bg-white'
                  : 'border-gold-500/50 bg-gold-100/40 shadow-sm'
              }`}
            >
              <div>
                <div className="text-sm font-bold text-pine-950">{n.title}</div>
                <div className="mt-0.5 text-xs text-pine-900/75">{n.body}</div>
                <div className="mt-1.5 text-[10px] text-pine-900/50">
                  {new Date(n.created_at).toLocaleString()}
                </div>
              </div>
              {!n.is_read && <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-crimson-600" />}
            </button>
          ))}
        </div>
      )}
    </AppShell>
  );
};
