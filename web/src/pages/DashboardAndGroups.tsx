import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Gift,
  Lock,
  MessageCircle,
  Plus,
  RefreshCw,
  Settings,
  Share2,
  Shuffle,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import {
  ChristmasLights,
  ChristmasWreathIcon,
  HangingOrnament,
  HollyCorner,
} from '../components/animations/ChristmasEffects';
import { AppShell } from '../components/layout/AppShell';
import type { ConversationSummary, GroupDetail, GroupSummary, MemberSummary } from '../types/api';

/* Screen 4: Home Dashboard */
export const HomeDashboardPage: React.FC = () => {
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [chats, setChats] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.listGroups(), api.listConversations()])
      .then(([g, c]) => {
        setGroups(g);
        setChats(c);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell title="Home Dashboard">
      <div className="relative mb-6 overflow-hidden rounded-3xl border border-gold-500/35 bg-gradient-to-r from-pine-900 via-pine-800 to-pine-900 p-5 text-ivory-50 shadow-md">
        <HollyCorner className="absolute right-2 top-2 opacity-80" flip />
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <ChristmasWreathIcon className="h-12 w-12 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-gold-400">
                Christmas Gift Exchange
              </div>
              <h2 className="font-serif text-xl font-bold text-ivory-50">
                Spread Joy, Keep the Mystery
              </h2>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/groups/create"
              className="inline-flex items-center gap-2 rounded-2xl bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-crimson-500"
            >
              <Plus className="h-4 w-4" /> Create Group
            </Link>
            <Link
              to="/groups/join"
              className="inline-flex items-center gap-2 rounded-2xl border border-gold-400/50 bg-ivory-50/10 px-4 py-2.5 text-sm font-semibold text-ivory-50 backdrop-blur-sm transition hover:bg-ivory-50/20"
            >
              <UserPlus className="h-4 w-4 text-gold-400" /> Join with Code
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-2xl bg-crimson-100 p-4 text-sm text-crimson-700">{error}</div>
      )}

      <section>
        <h2 className="font-serif text-xl font-bold text-pine-950">Your Gift Exchange Groups</h2>
        {loading ? (
          <p className="mt-4 text-sm text-pine-900/60">Loading groups...</p>
        ) : groups.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-dashed border-pine-800/25 bg-white p-8 text-center">
            <Gift className="mx-auto h-10 w-10 text-gold-500" />
            <p className="mt-3 font-serif text-lg font-bold text-pine-950">No groups yet</p>
            <p className="mt-1 text-sm text-pine-900/70">
              Create your first Chrisma Christi group or join one with an invite code.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {groups.map((g) => (
              <Link
                key={g.id}
                to={`/groups/${g.id}`}
                className="group rounded-3xl border border-ivory-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-gold-500/50 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-serif text-lg font-bold text-pine-950 group-hover:text-crimson-600">
                    {g.name}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      g.is_locked
                        ? 'bg-pine-100 text-pine-900'
                        : 'bg-gold-100 text-gold-600'
                    }`}
                  >
                    {g.is_locked ? 'Shuffled & Locked' : 'Open'}
                  </span>
                </div>
                {g.description && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-pine-900/70">{g.description}</p>
                )}
                <div className="mt-4 flex items-center justify-between text-xs text-pine-900/70">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-pine-700" /> {g.member_count} participants
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {chats.length > 0 && (
        <section className="mt-8">
          <h2 className="font-serif text-xl font-bold text-pine-950">Recent Anonymous Chats</h2>
          <div className="mt-3 space-y-2.5">
            {chats.slice(0, 4).map((c) => (
              <Link
                key={c.id}
                to={`/chats/${c.id}`}
                className="flex items-center justify-between rounded-2xl border border-ivory-200 bg-white px-4 py-3.5 shadow-sm hover:border-gold-500/50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-pine-900 text-gold-400">
                    <MessageCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-pine-950">
                      {c.counterparty.display_name}
                    </div>
                    <div className="text-xs text-pine-900/65">
                      {c.group_name} · {c.last_message_preview || 'Start chatting secretly'}
                    </div>
                  </div>
                </div>
                {c.unread_count > 0 && (
                  <span className="rounded-full bg-crimson-600 px-2.5 py-0.5 text-xs font-bold text-white">
                    {c.unread_count}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}
    </AppShell>
  );
};

/* Screen 5: Create Group */
export const CreateGroupPage: React.FC = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await api.createGroup({
        name,
        description: description || undefined,
      });
      navigate(`/groups/${created.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create group.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell title="Create Group">
      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-lg space-y-4 rounded-3xl border border-ivory-200 bg-white p-6 shadow-sm"
      >
        <h2 className="font-serif text-xl font-bold text-pine-950">Start a Christmas Exchange</h2>
        {error && <div className="rounded-xl bg-crimson-100 p-3 text-xs text-crimson-700">{error}</div>}

        <div>
          <label className="block text-xs font-semibold text-pine-900">Group Name *</label>
          <input
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Holiday Gift Exchange 2026"
            className="mt-1 w-full rounded-xl border border-ivory-200 px-3.5 py-2.5 text-sm outline-none focus:border-pine-700"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-pine-900">Description & Rules</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Gift theme, exchange venue, or wrap notes..."
            className="mt-1 w-full rounded-xl border border-ivory-200 px-3.5 py-2.5 text-sm outline-none focus:border-pine-700"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-2xl bg-crimson-600 py-3 text-sm font-semibold text-white shadow hover:bg-crimson-500 disabled:opacity-60"
        >
          {busy ? 'Creating...' : 'Create Group & Generate Invite Code'}
        </button>
      </form>
    </AppShell>
  );
};

/* Screen 6: Join Group */
export const JoinGroupPage: React.FC = () => {
  const { code: paramCode } = useParams();
  const navigate = useNavigate();
  const [code, setCode] = useState(paramCode || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const group = await api.joinGroup(code.trim().toUpperCase());
      navigate(`/groups/${group.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid or expired invite code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell title="Join Group">
      <form
        onSubmit={handleJoin}
        className="mx-auto max-w-md space-y-4 rounded-3xl border border-ivory-200 bg-white p-6 shadow-sm"
      >
        <h2 className="font-serif text-xl font-bold text-pine-950">Enter Invitation Code</h2>
        <p className="text-xs text-pine-900/70">
          Paste the 8-character code shared by your group to join the Secret Santa exchange.
        </p>
        {error && <div className="rounded-xl bg-crimson-100 p-3 text-xs text-crimson-700">{error}</div>}
        <input
          type="text"
          required
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="ABCD2345"
          className="w-full rounded-2xl border border-ivory-200 px-4 py-3 text-center font-mono text-lg font-bold tracking-widest uppercase outline-none focus:border-pine-700"
        />
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-2xl bg-pine-900 py-3 text-sm font-semibold text-gold-400 shadow hover:bg-pine-800 disabled:opacity-60"
        >
          {busy ? 'Joining...' : 'Join Christmas Group'}
        </button>
      </form>
    </AppShell>
  );
};

/* Shared owner-only Delete Group confirmation control */
const DeleteGroupCard: React.FC<{ groupId: string; groupName: string }> = ({
  groupId,
  groupName,
}) => {
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.deleteGroup(groupId);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete group.');
      setBusy(false);
    }
  };

  return (
    <div className="rounded-3xl border border-crimson-500/30 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-base font-bold text-crimson-700">Delete Group</h3>
          <p className="mt-0.5 text-xs text-pine-900/70">
            Permanently remove this exchange, its participants, assignments, and anonymous chats.
          </p>
        </div>
        {!confirming && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="inline-flex items-center gap-2 rounded-2xl border border-crimson-500/40 bg-crimson-100/70 px-4 py-2 text-xs font-semibold text-crimson-700 transition hover:bg-crimson-600 hover:text-white"
          >
            <Trash2 className="h-4 w-4" /> Delete Group
          </button>
        )}
      </div>

      {error && <div className="mt-3 rounded-xl bg-crimson-100 p-2.5 text-xs text-crimson-700">{error}</div>}

      {confirming && (
        <div className="mt-4 rounded-2xl border border-crimson-500/30 bg-crimson-100/40 p-4">
          <p className="text-xs font-medium text-pine-950">
            Delete <span className="font-bold">{groupName}</span> permanently? This cannot be undone.
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDelete()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-crimson-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-crimson-500 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> {busy ? 'Deleting...' : 'Confirm Delete'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirming(false)}
              className="rounded-xl border border-ivory-200 bg-white px-4 py-2 text-xs font-semibold text-pine-900 hover:bg-ivory-100"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/* Screen 7: Group Details */
export const GroupDetailsPage: React.FC = () => {
  const { groupId = '' } = useParams();
  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getGroup(groupId)
      .then(setGroup)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Unable to load group.'));
  }, [groupId]);

  if (error) {
    return (
      <AppShell title="Group Details">
        <div className="rounded-2xl bg-crimson-100 p-4 text-sm text-crimson-700">{error}</div>
      </AppShell>
    );
  }
  if (!group) {
    return (
      <AppShell title="Group Details">
        <p className="text-sm text-pine-900/60">Loading group details...</p>
      </AppShell>
    );
  }

  return (
    <AppShell title={group.name}>
      <div className="relative overflow-hidden rounded-3xl border border-gold-500/35 bg-gradient-to-br from-pine-950 via-pine-900 to-pine-800 text-ivory-50 shadow-xl">
        <ChristmasLights count={14} />
        <div className="pointer-events-none absolute right-6 top-2 flex gap-4">
          <HangingOrnament color="crimson" stringHeight={18} delay="0.2s" />
          <HangingOrnament color="gold" stringHeight={28} delay="0.7s" />
        </div>
        <div className="relative z-10 p-6 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ivory-50/15 px-3 py-1 text-xs font-semibold text-gold-400">
            {group.is_locked ? <Lock className="h-3.5 w-3.5" /> : <Gift className="h-3.5 w-3.5" />}
            {group.is_locked ? 'Assignments Locked' : 'Open for Participants'}
          </span>
          <span className="text-xs text-ivory-100/75">{group.member_count} Participants</span>
        </div>
        <h2 className="mt-3 font-serif text-2xl font-bold">{group.name}</h2>
        {group.description && <p className="mt-1.5 text-sm text-ivory-100/80">{group.description}</p>}

        <div className="mt-6 flex flex-wrap gap-3">
          {!group.is_locked ? (
            <Link
              to={`/groups/${group.id}/shuffle-confirm`}
              className="inline-flex items-center gap-2 rounded-2xl bg-crimson-600 px-5 py-3 text-sm font-semibold text-white shadow hover:bg-crimson-500"
            >
              <Shuffle className="h-4 w-4" /> Initiate Secret Shuffle
            </Link>
          ) : (
            <Link
              to={`/groups/${group.id}/reveal`}
              className="inline-flex items-center gap-2 rounded-2xl bg-gold-500 px-5 py-3 text-sm font-bold text-pine-950 shadow hover:bg-gold-400"
            >
              <Gift className="h-4 w-4" /> Reveal My Secret Recipient
            </Link>
          )}
        </div>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Link
          to={`/groups/${group.id}/participants`}
          className="flex items-center gap-3 rounded-2xl border border-ivory-200 bg-white p-4 shadow-sm hover:border-gold-500/50"
        >
          <Users className="h-5 w-5 text-pine-800" />
          <div>
            <div className="text-sm font-semibold">Participants</div>
            <div className="text-xs text-pine-900/65">{group.member_count} members</div>
          </div>
        </Link>
        <Link
          to={`/groups/${group.id}/invite`}
          className="flex items-center gap-3 rounded-2xl border border-ivory-200 bg-white p-4 shadow-sm hover:border-gold-500/50"
        >
          <Share2 className="h-5 w-5 text-crimson-600" />
          <div>
            <div className="text-sm font-semibold">Invite Friends</div>
            <div className="text-xs text-pine-900/65">Code: {group.active_invite_code || '—'}</div>
          </div>
        </Link>
        <Link
          to={`/groups/${group.id}/settings`}
          className="flex items-center gap-3 rounded-2xl border border-ivory-200 bg-white p-4 shadow-sm hover:border-gold-500/50"
        >
          <Settings className="h-5 w-5 text-gold-600" />
          <div>
            <div className="text-sm font-semibold">Group Settings</div>
            <div className="text-xs text-pine-900/65">Edit, reset, delete, or leave</div>
          </div>
        </Link>
      </div>

      {group.my_role === 'OWNER' && (
        <div className="mt-6">
          <DeleteGroupCard groupId={group.id} groupName={group.name} />
        </div>
      )}
    </AppShell>
  );
};

/* Screen 8: Group Participants */
export const GroupParticipantsPage: React.FC = () => {
  const { groupId = '' } = useParams();
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listMembers(groupId)
      .then(setMembers)
      .finally(() => setLoading(false));
  }, [groupId]);

  return (
    <AppShell title="Group Participants">
      <div className="space-y-3">
        {loading ? (
          <p className="text-sm text-pine-900/60">Loading participants...</p>
        ) : (
          members.map((m) => (
            <div
              key={m.user_id}
              className="flex items-center justify-between rounded-2xl border border-ivory-200 bg-white px-4 py-3.5 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-pine-100 font-serif text-base font-bold text-pine-900">
                  {m.display_name.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <div className="text-sm font-semibold text-pine-950">{m.display_name}</div>
                  <div className="text-xs text-pine-900/60">
                    Joined {new Date(m.joined_at).toLocaleDateString()}
                  </div>
                </div>
              </div>
              <span className="rounded-full bg-ivory-100 px-3 py-1 text-xs font-semibold text-pine-900">
                {m.role}
              </span>
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
};

/* Screen 9: Invitation Sharing */
export const InvitationSharingPage: React.FC = () => {
  const { groupId = '' } = useParams();
  const [code, setCode] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getGroup(groupId)
      .then((g) => setCode(g.active_invite_code || ''))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Unable to load code.'));
  }, [groupId]);

  const shareUrl = `${window.location.origin}${window.location.pathname}#/groups/join/${code}`;

  const copyText = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const regenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      const inv = await api.createInvitation(groupId);
      setCode(inv.code);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot regenerate invite code.');
    } finally {
      setBusy(false);
    }
  };

  const nativeShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: 'Join my Chrisma Christi Secret Santa!',
        text: `Join our Secret Santa group with code ${code}`,
        url: shareUrl,
      });
    } else {
      await copyText(shareUrl);
    }
  };

  return (
    <AppShell title="Invitation Sharing">
      <div className="relative mx-auto max-w-md overflow-hidden rounded-3xl border border-gold-500/35 bg-white text-center shadow-md">
        <div className="h-2 w-full bg-candy-stripe" />
        <HollyCorner className="absolute left-2 top-3 opacity-80" />
        <HollyCorner className="absolute right-2 top-3 opacity-80" flip />
        <div className="p-6 pt-8">
        <h2 className="font-serif text-xl font-bold text-pine-950">Invite Participants</h2>
        <p className="mt-1 text-xs text-pine-900/70">
          Share this code or link so friends can join before the Secret Santa shuffle.
        </p>

        {error && <div className="mt-3 rounded-xl bg-crimson-100 p-3 text-xs text-crimson-700">{error}</div>}

        <div className="mt-5 rounded-2xl border border-gold-500/40 bg-ivory-100 py-4 font-mono text-2xl font-extrabold tracking-[0.25em] text-pine-950">
          {code || '--------'}
        </div>

        <div className="mt-4 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => void copyText(shareUrl)}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-pine-900 py-3 text-sm font-semibold text-gold-400 hover:bg-pine-800"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied Invite Link!' : 'Copy Invite Link'}
          </button>
          <button
            type="button"
            onClick={() => void nativeShare()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-crimson-600 py-3 text-sm font-semibold text-white hover:bg-crimson-500"
          >
            <Share2 className="h-4 w-4" /> Share Invite
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void regenerate()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-ivory-200 py-2.5 text-xs font-semibold text-pine-900 hover:bg-ivory-100"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Generate New Code
          </button>
        </div>
        </div>
      </div>
    </AppShell>
  );
};

/* Screen 15: Group Settings */
export const GroupSettingsPage: React.FC = () => {
  const { groupId = '' } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [confirmName, setConfirmName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getGroup(groupId).then((g) => {
      setGroup(g);
      setName(g.name);
      setDescription(g.description || '');
    });
  }, [groupId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const updated = await api.updateGroup(groupId, { name, description });
      setGroup(updated);
      setNotice('Group settings saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save.');
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const updated = await api.resetGroup(groupId, confirmName);
      setGroup(updated);
      setConfirmName('');
      setNotice('Group assignments have been reset. You may shuffle again.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to reset group.');
    }
  };

  const handleLeave = async () => {
    setError(null);
    try {
      await api.leaveGroup(groupId);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot leave group.');
    }
  };

  if (!group) {
    return (
      <AppShell title="Group Settings">
        <p className="text-sm text-pine-900/60">Loading settings...</p>
      </AppShell>
    );
  }

  const isOwner = group.my_role === 'OWNER';

  return (
    <AppShell title="Group Settings">
      <div className="mx-auto max-w-lg space-y-6">
        {error && <div className="rounded-xl bg-crimson-100 p-3 text-xs text-crimson-700">{error}</div>}
        {notice && <div className="rounded-xl bg-pine-100 p-3 text-xs text-pine-900">{notice}</div>}

        {isOwner && (
          <form onSubmit={handleSave} className="space-y-4 rounded-3xl border border-ivory-200 bg-white p-6 shadow-sm">
            <h2 className="font-serif text-lg font-bold">Edit Group Details</h2>
            <div>
              <label className="block text-xs font-semibold text-pine-900">Group Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-ivory-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-pine-900">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-xl border border-ivory-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-2xl bg-pine-900 px-5 py-2.5 text-sm font-semibold text-gold-400"
            >
              Save Changes
            </button>
          </form>
        )}

        {isOwner && group.is_locked && (
          <form onSubmit={handleReset} className="space-y-3 rounded-3xl border border-crimson-500/30 bg-white p-6 shadow-sm">
            <h2 className="font-serif text-lg font-bold text-crimson-700">Reset Secret Santa Round</h2>
            <p className="text-xs text-pine-900/70">
              This clears all current assignments and anonymous chats so the group can shuffle again.
              Type <span className="font-bold">{group.name}</span> to confirm.
            </p>
            <input
              type="text"
              required
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              placeholder={group.name}
              className="w-full rounded-xl border border-ivory-200 px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="rounded-2xl bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Confirm Group Reset
            </button>
          </form>
        )}

        {isOwner && (
          <DeleteGroupCard groupId={group.id} groupName={group.name} />
        )}

        {!isOwner && (
          <div className="rounded-3xl border border-ivory-200 bg-white p-6 shadow-sm">
            <h2 className="font-serif text-lg font-bold">Membership</h2>
            <p className="mt-1 text-xs text-pine-900/70">
              You can leave the group only while it is still open before shuffling.
            </p>
            <button
              type="button"
              disabled={group.is_locked}
              onClick={() => void handleLeave()}
              className="mt-4 rounded-2xl bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              Leave Group
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
};
