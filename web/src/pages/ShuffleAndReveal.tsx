import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Gift, Lock, MessageCircle, ShieldCheck, Shuffle, Sparkles, Star } from 'lucide-react';
import { api, ApiError } from '../api/client';
import {
  ChristmasLights,
  ChristmasWreathIcon,
  FestiveConfettiBurst,
  GiftBoxVisual,
  HangingOrnament,
  HollyCorner,
} from '../components/animations/ChristmasEffects';
import { AppShell } from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';
import type { MemberSummary, MyAssignment, ShuffleValidation } from '../types/api';

/* Screen 10: Shuffle Confirmation */
export const ShuffleConfirmationPage: React.FC = () => {
  const { groupId = '' } = useParams();
  const navigate = useNavigate();
  const [validation, setValidation] = useState<ShuffleValidation | null>(null);
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.validateShuffle(groupId), api.listMembers(groupId)])
      .then(([v, m]) => {
        setValidation(v);
        setMembers(m);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Unable to validate shuffle.'));
  }, [groupId]);

  const handleConfirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.initiateShuffle(groupId);
      navigate(`/groups/${groupId}/shuffling`, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Shuffle failed.');
      setBusy(false);
    }
  };

  return (
    <AppShell title="Confirm Secret Shuffle">
      <div className="relative mx-auto max-w-lg overflow-hidden rounded-3xl border border-gold-500/35 bg-white shadow-lg">
        <div className="h-2 w-full bg-candy-stripe" />
        <HollyCorner className="absolute right-2 top-3 opacity-80" flip />

        <div className="p-6 pt-7">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gold-500/30 bg-crimson-100 text-crimson-600 shadow-sm">
              <Shuffle className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-serif text-xl font-bold text-pine-950">Ready to Draw Names?</h2>
              <p className="text-xs text-pine-900/70">
                Assignments lock immediately and remain 100% private.
              </p>
            </div>
          </div>

          {error && <div className="mt-4 rounded-xl bg-crimson-100 p-3 text-xs text-crimson-700">{error}</div>}

          <div className="mt-5 rounded-2xl border border-gold-500/20 bg-ivory-100 p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-pine-900/70">
              Holiday Participants ({members.length})
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {members.map((m, idx) => (
                <span
                  key={m.user_id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-pine-800/15 bg-white px-3 py-1 text-xs font-medium text-pine-950 shadow-sm"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      idx % 3 === 0 ? 'bg-crimson-500' : idx % 3 === 1 ? 'bg-pine-700' : 'bg-gold-500'
                    }`}
                  />
                  {m.display_name}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-pine-100 p-3.5 text-xs text-pine-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-pine-700" />
            <span>
              Nobody can draw themselves, no two people get the same recipient, and no one—not even
              the group owner—can view the complete list.
            </span>
          </div>

          {validation && !validation.can_shuffle && validation.reason && (
            <div className="mt-4 rounded-xl bg-gold-100 p-3 text-xs font-semibold text-gold-600">
              {validation.reason}
            </div>
          )}

          <div className="mt-6 flex gap-3">
            <Link
              to={`/groups/${groupId}`}
              className="flex-1 rounded-2xl border border-ivory-200 py-3 text-center text-sm font-semibold text-pine-900 hover:bg-ivory-100"
            >
              Cancel
            </Link>
            <button
              type="button"
              disabled={busy || !validation?.can_shuffle}
              onClick={() => void handleConfirm()}
              className="flex-1 rounded-2xl bg-crimson-600 py-3 text-sm font-semibold text-white shadow hover:bg-crimson-500 disabled:opacity-50"
            >
              {busy ? 'Shuffling...' : 'Shuffle & Lock'}
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
};

/* Screen 11: Creative Christmas Shuffle Carousel & Snow Globe Animation (NEVER displays mappings) */
type ShufflePhase = 'gathering' | 'spinning' | 'sealed';

const STATUS_MESSAGES: Record<ShufflePhase, string> = {
  gathering: 'Gathering holiday ornaments into the snow globe...',
  spinning: 'Spinning the North Pole carousel & sealing envelopes...',
  sealed: 'Every participant has been privately matched in complete secrecy!',
};

export const ChristmasShuffleAnimationPage: React.FC = () => {
  const { groupId = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [tick, setTick] = useState(0);
  const [phase, setPhase] = useState<ShufflePhase>('gathering');
  const [progress, setProgress] = useState(8);

  useEffect(() => {
    api.listMembers(groupId).then(setMembers).catch(() => {});

    const tickInterval = setInterval(() => setTick((t) => t + 1), 130);
    const progressInterval = setInterval(() => {
      setProgress((prev) => (prev < 100 ? Math.min(100, prev + 3) : 100));
    }, 105);

    const spinTimer = setTimeout(() => setPhase('spinning'), 950);
    const sealTimer = setTimeout(() => {
      clearInterval(tickInterval);
      clearInterval(progressInterval);
      setProgress(100);
      setPhase('sealed');
    }, 3500);

    return () => {
      clearInterval(tickInterval);
      clearInterval(progressInterval);
      clearTimeout(spinTimer);
      clearTimeout(sealTimer);
    };
  }, [groupId]);

  const candidateMembers = members.filter((m) => m.user_id !== user?.id);
  const displayPool = candidateMembers.length > 0 ? candidateMembers : members;
  const orbitPool = (members.length > 0 ? members : [{ user_id: 's', display_name: 'Santa' }]).slice(0, 8);
  const activeName =
    displayPool.length > 0 ? displayPool[tick % displayPool.length].display_name : 'Secret Santa';

  const done = phase === 'sealed';
  const orbitClass = phase === 'spinning' ? 'animate-orbit-fast' : 'animate-orbit-slow';
  const counterOrbitClass =
    phase === 'spinning' ? 'animate-counter-orbit-fast' : 'animate-counter-orbit-slow';

  return (
    <AppShell title="Shuffling Names...">
      <div className="relative mx-auto max-w-lg overflow-hidden rounded-3xl border border-gold-500/40 bg-gradient-to-b from-pine-950 via-pine-900 to-pine-950 text-center text-ivory-50 shadow-2xl">
        <ChristmasLights count={14} />

        <div className="pointer-events-none absolute inset-x-6 top-2 flex justify-between">
          <HangingOrnament color="crimson" stringHeight={22} delay="0s" />
          <HangingOrnament color="gold" stringHeight={30} delay="0.6s" />
        </div>

        <div className="relative z-10 px-6 pb-8 pt-4">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/40 bg-ivory-50/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-gold-400">
            <Sparkles className="h-3.5 w-3.5" />
            {phase === 'gathering'
              ? 'Step 1 · Gathering'
              : phase === 'spinning'
                ? 'Step 2 · Magic Draw'
                : 'Step 3 · Sealed'}
          </div>

          <h2 className="mt-3 font-serif text-2xl font-bold sm:text-3xl">
            {done ? 'Your Mystery Gift Box is Ready!' : 'North Pole Secret Draw'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-ivory-100/80">
            {STATUS_MESSAGES[phase]}
          </p>

          {/* Interactive Snow Globe & Orbiting Participant Ornaments */}
          <div className="relative mx-auto my-6 flex h-72 w-72 items-center justify-center">
            {/* Outer Golden Halo */}
            <div
              className={`absolute inset-2 rounded-full border-2 border-dashed border-gold-400/35 transition-transform duration-700 ${
                phase === 'spinning' ? 'scale-105 border-gold-400/70' : 'scale-100'
              }`}
            />
            <div className="animate-festive-pulse absolute inset-8 rounded-full bg-gradient-to-tr from-gold-500/20 via-crimson-500/15 to-pine-700/30 blur-xl" />

            {/* Orbiting Ornament Chips */}
            {!done && (
              <div className={`absolute inset-0 ${orbitClass}`}>
                {orbitPool.map((m, idx) => {
                  const angle = (idx / orbitPool.length) * Math.PI * 2 - Math.PI / 2;
                  const radius = 112;
                  const x = Math.cos(angle) * radius;
                  const y = Math.sin(angle) * radius;
                  const ornamentColors = [
                    'border-gold-400/80 bg-crimson-600 text-ivory-50',
                    'border-gold-400/80 bg-pine-800 text-gold-400',
                    'border-crimson-500/60 bg-gold-500 text-pine-950',
                  ];
                  return (
                    <div
                      key={m.user_id}
                      className="absolute left-1/2 top-1/2"
                      style={{
                        transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`,
                      }}
                    >
                      <div
                        className={`${counterOrbitClass} flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-lg ${
                          ornamentColors[idx % ornamentColors.length]
                        }`}
                      >
                        <Star className="h-2.5 w-2.5 shrink-0 fill-current" />
                        <span className="max-w-[74px] truncate">{m.display_name}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Center Gift Vortex / Sealed Box */}
            <div className="relative z-10 flex flex-col items-center justify-center">
              {done && <FestiveConfettiBurst />}
              <GiftBoxVisual wiggle={!done} opened={false} />
            </div>
          </div>

          {/* Progress Bar & Candidate Spotlight */}
          {!done ? (
            <div className="mx-auto max-w-xs space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/50 bg-ivory-50/10 px-5 py-2 text-sm font-semibold text-gold-400 shadow-inner backdrop-blur-sm">
                <Sparkles className="h-4 w-4 animate-spin" />
                <span>Mixing: {activeName}</span>
              </div>

              <div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-pine-950/80 ring-1 ring-gold-500/30">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-crimson-500 via-gold-400 to-pine-700 transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] font-medium text-ivory-100/65">
                  <span>Zero self-matches verified</span>
                  <span>{progress}%</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="animate-reveal-pop space-y-3">
              <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-pine-800/80 px-4 py-1.5 text-xs font-semibold text-gold-400 ring-1 ring-gold-400/40">
                <Lock className="h-3.5 w-3.5" /> Assignments Encrypted & Locked
              </div>
              <button
                type="button"
                onClick={() => navigate(`/groups/${groupId}/reveal`, { replace: true })}
                className="w-full rounded-2xl bg-gradient-to-r from-gold-500 via-gold-400 to-gold-500 py-3.5 text-sm font-bold text-pine-950 shadow-xl transition hover:scale-[1.01] hover:brightness-105"
              >
                Open My Mystery Gift Box
              </button>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};

/* Screen 12: Secret Recipient Reveal */
export const SecretRecipientRevealPage: React.FC = () => {
  const { groupId = '' } = useParams();
  const { user } = useAuth();
  const [assignment, setAssignment] = useState<MyAssignment | null>(null);
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setAssignment(null);
    setOpened(false);
    setError(null);

    api
      .getMyAssignment(groupId)
      .then((data) => {
        if (cancelled) return;
        if (user && data.recipient_id === user.id) {
          setError('Session mismatch detected. Please refresh or sign in again.');
          return;
        }
        setAssignment(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Unable to fetch assignment.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [groupId, user?.id]);

  return (
    <AppShell title="Secret Recipient Reveal">
      <div className="relative mx-auto max-w-md overflow-hidden rounded-3xl border border-gold-500/45 bg-white text-center shadow-xl">
        <div className="h-2 w-full bg-candy-stripe" />
        <HollyCorner className="absolute left-2 top-3 opacity-80" />
        <HollyCorner className="absolute right-2 top-3 opacity-80" flip />

        <div className="p-7 pt-8">
          {user && (
            <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-gold-500/30 bg-ivory-100 px-3.5 py-1 text-xs text-pine-900/80">
              <ChristmasWreathIcon className="h-4 w-4" />
              <span>
                Signed in as <span className="font-semibold text-pine-950">{user.display_name}</span> ({user.email})
              </span>
            </div>
          )}

          {error ? (
            <div className="rounded-xl bg-crimson-100 p-4 text-sm text-crimson-700">{error}</div>
          ) : !assignment ? (
            <p className="py-8 text-sm text-pine-900/60">Retrieving your sealed envelope...</p>
          ) : !opened ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-pine-100 px-3 py-1 text-xs font-semibold text-pine-900">
                <Lock className="h-3.5 w-3.5" /> Private to You Only
              </span>
              <h2 className="mt-4 font-serif text-2xl font-bold text-pine-950">
                Tap to Open Your Gift Box
              </h2>
              <p className="mt-1 text-xs text-pine-900/70">
                Make sure nobody is peeking over your shoulder!
              </p>
              <div className="my-6">
                <GiftBoxVisual wiggle onClick={() => setOpened(true)} />
              </div>
              <button
                type="button"
                onClick={() => setOpened(true)}
                className="w-full rounded-2xl bg-gradient-to-r from-crimson-600 to-crimson-500 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-105"
              >
                Reveal My Recipient
              </button>
            </>
          ) : (
            <div className="relative animate-reveal-pop">
              <GiftBoxVisual opened wiggle={false} />

              <div className="mt-2 rounded-3xl border border-gold-500/40 bg-gradient-to-b from-ivory-50 to-ivory-100 p-5 shadow-inner">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-gold-400 bg-pine-900 font-serif text-xl font-bold text-gold-400 shadow">
                  {assignment.recipient_display_name.slice(0, 1).toUpperCase()}
                </div>
                <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-crimson-600">
                  You are the Secret Santa for
                </p>
                <h2 className="mt-1 font-serif text-3xl font-extrabold text-pine-950">
                  {assignment.recipient_display_name}
                </h2>
                {assignment.recipient_bio && (
                  <p className="mt-2.5 text-sm text-pine-900/80">{assignment.recipient_bio}</p>
                )}
                <div className="mt-4 rounded-2xl border border-gold-500/25 bg-white p-4 text-left shadow-sm">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-pine-900">
                    <Gift className="h-4 w-4 text-crimson-600" /> Wishlist Hints
                  </div>
                  <p className="mt-1 text-sm text-pine-900/80">
                    {assignment.recipient_wishlist_notes ||
                      'No wishlist added yet — message them anonymously to ask!'}
                  </p>
                </div>
              </div>

              <Link
                to={`/chats/${assignment.conversation_id}`}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-pine-900 py-3.5 text-sm font-semibold text-gold-400 shadow-lg transition hover:bg-pine-800"
              >
                <MessageCircle className="h-4 w-4" /> Open Anonymous Chat
              </Link>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};
