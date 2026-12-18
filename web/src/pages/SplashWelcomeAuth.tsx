import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Gift, Lock, MessageSquareHeart, ShieldCheck, Sparkles } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { ChristmasLights, ChristmasWreathIcon, HangingOrnament, HollyCorner, Snowfall } from '../components/animations/ChristmasEffects';
import { useAuth } from '../context/AuthContext';

/* Screen 1: Splash Screen */
export const SplashScreen: React.FC = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(() => {
      navigate(user ? '/dashboard' : '/welcome', { replace: true });
    }, 1400);
    return () => clearTimeout(timer);
  }, [loading, user, navigate]);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-pine-950 via-pine-900 to-pine-800 px-6 text-center text-ivory-50">
      <Snowfall count={30} variant="light" />
      <div className="animate-festive-pulse pointer-events-none absolute h-72 w-72 rounded-full bg-gold-500/20 blur-3xl" />
      <div className="relative z-10 animate-reveal-pop">
        <div className="relative mx-auto mb-6 flex h-28 w-28 items-center justify-center rounded-3xl border-2 border-gold-400/70 bg-gradient-to-br from-crimson-500 to-crimson-700 shadow-2xl">
          <HollyCorner className="absolute -left-4 -top-4" />
          <HollyCorner className="absolute -right-4 -top-4" flip />
          <Gift className="h-12 w-12 text-gold-400" />
        </div>
        <h1 className="font-serif text-4xl font-bold tracking-tight md:text-5xl">Chrisma Christi</h1>
        <p className="mt-3 text-base font-medium text-gold-400">Keep the Giver a Mystery.</p>
      </div>
    </div>
  );
};

/* Screen 2: Welcome Screen */
export const WelcomeScreen: React.FC = () => {
  return (
    <div className="relative overflow-hidden min-h-screen bg-gradient-to-b from-pine-950 via-pine-900 to-pine-800 text-ivory-50">
      <div className="h-1.5 w-full bg-candy-stripe" />
      <Snowfall count={30} variant="light" />
      <ChristmasLights count={18} />

      <div className="pointer-events-none absolute inset-x-0 top-8 z-10 mx-auto flex max-w-5xl justify-between px-8">
        <div className="flex gap-5">
          <HangingOrnament color="crimson" stringHeight={34} delay="0s" />
          <HangingOrnament color="gold" stringHeight={52} delay="0.5s" />
        </div>
        <div className="flex gap-5">
          <HangingOrnament color="pine" stringHeight={46} delay="0.9s" />
          <HangingOrnament color="crimson" stringHeight={28} delay="0.3s" />
        </div>
      </div>

      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-4rem)] max-w-4xl flex-col items-center justify-center px-6 py-12 text-center">
        <div className="mb-4 flex items-center justify-center">
          <ChristmasWreathIcon className="h-14 w-14 drop-shadow-lg" />
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-gold-500/40 bg-ivory-50/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-gold-400 backdrop-blur-sm">
          <Sparkles className="h-3.5 w-3.5" />
          Anonymous Christmas Gift Exchange
        </span>

        <h1 className="mt-6 font-serif text-4xl font-extrabold leading-tight sm:text-6xl">
          Chrisma Christi
        </h1>
        <p className="mt-3 font-serif text-xl text-gold-400 sm:text-2xl">
          Keep the Giver a Mystery.
        </p>
        <p className="mt-4 max-w-xl text-sm text-ivory-100/80 sm:text-base">
          Create festive Secret Santa groups, lock cryptographically fair assignments, and chat
          privately with your recipient without ever revealing who you are.
        </p>

        <div className="mt-10 grid w-full max-w-3xl gap-4 text-left sm:grid-cols-3">
          {[
            {
              icon: Lock,
              title: 'Zero-Leak Shuffle',
              desc: 'Nobody—not even the organizer—can see the full assignment list.',
            },
            {
              icon: MessageSquareHeart,
              title: 'Anonymous Chat',
              desc: 'Ask about gift preferences while appearing only as "Your Secret Santa".',
            },
            {
              icon: ShieldCheck,
              title: 'Fair Derangement',
              desc: 'Guaranteed unique matches with zero self-assignments and atomic locks.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-ivory-50/15 bg-ivory-50/10 p-5 backdrop-blur-sm"
            >
              <Icon className="h-6 w-6 text-gold-400" />
              <h3 className="mt-3 font-serif text-lg font-bold">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ivory-100/80">{desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex w-full max-w-sm flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            to="/auth?mode=register"
            className="flex-1 rounded-2xl bg-crimson-600 px-6 py-3.5 text-center text-sm font-semibold text-white shadow-lg transition hover:bg-crimson-500"
          >
            Get Started
          </Link>
          <Link
            to="/auth?mode=login"
            className="flex-1 rounded-2xl border border-gold-500/50 bg-ivory-50/10 px-6 py-3.5 text-center text-sm font-semibold text-ivory-50 transition hover:bg-ivory-50/20"
          >
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'test.org',
  'test.net',
  'dummy.com',
  'fake.com',
  'fakemail.com',
  'sample.com',
  'invalid.com',
  'localhost',
  'domain.com',
  'email.com',
  'mailinator.com',
  'guerrillamail.com',
  '10minutemail.com',
  'tempmail.com',
  'temp-mail.org',
  'yopmail.com',
  'trashmail.com',
  'throwawaymail.com',
  'getnada.com',
  'dispostable.com',
  'mohmal.com',
  'maildrop.cc',
  'fakeinbox.com',
]);

function isBlockedDummyEmail(value: string): boolean {
  const parts = value.trim().toLowerCase().split('@');
  if (parts.length !== 2) return true;
  const domain = parts[1];
  if (!domain || !domain.includes('.')) return true;
  if (['.test', '.example', '.invalid', '.local', '.localhost'].some((tld) => domain.endsWith(tld))) {
    return true;
  }
  for (const blocked of BLOCKED_EMAIL_DOMAINS) {
    if (domain === blocked || domain.endsWith(`.${blocked}`)) {
      return true;
    }
  }
  return false;
}

/* Screen 3: Login, Registration & Password Recovery */
export const AuthScreen: React.FC = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const initialMode = new URLSearchParams(location.search).get('mode');
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(
    initialMode === 'register' ? 'register' : 'login',
  );

  useEffect(() => {
    const queryMode = new URLSearchParams(location.search).get('mode');
    if (queryMode === 'register' || queryMode === 'login') {
      setMode(queryMode);
      setError(null);
    }
  }, [location.search]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
        navigate('/dashboard', { replace: true });
      } else if (mode === 'register') {
        if (isBlockedDummyEmail(email)) {
          setError('Please enter your actual email address (dummy or disposable emails are not allowed).');
          setBusy(false);
          return;
        }
        await register(email, password, displayName);
        navigate('/dashboard', { replace: true });
      } else if (resetStep === 'request') {
        const res = await api.requestPasswordReset(email);
        setNotice(res.message);
        if (res.reset_token) setResetToken(res.reset_token);
        setResetStep('confirm');
      } else {
        const res = await api.confirmPasswordReset(resetToken, newPassword);
        setNotice(res.message);
        setMode('login');
        setResetStep('request');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reach server.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-pine-950 via-pine-900 to-pine-800 px-4 py-10">
      <Snowfall count={24} variant="light" />
      <div className="absolute inset-x-0 top-0 z-10">
        <div className="h-1.5 w-full bg-candy-stripe" />
        <ChristmasLights count={16} />
      </div>

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-gold-500/40 bg-ivory-50 shadow-2xl">
        <div className="h-2 w-full bg-candy-stripe" />
        <HollyCorner className="absolute left-2 top-3 opacity-85" />
        <HollyCorner className="absolute right-2 top-3 opacity-85" flip />
        <div className="p-7 pt-8">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-gold-400/50 bg-pine-900 text-gold-400 shadow-md">
            <Gift className="h-7 w-7" />
          </div>
          <h1 className="mt-3 font-serif text-2xl font-bold text-pine-950">Chrisma Christi</h1>
          <p className="text-xs font-medium text-pine-800/75">Keep the Giver a Mystery</p>
        </div>

        {mode !== 'reset' && (
          <div className="mt-6 grid grid-cols-2 rounded-2xl bg-ivory-200/70 p-1">
            {(['login', 'register'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setMode(tab);
                  setError(null);
                }}
                className={`rounded-xl py-2 text-sm font-semibold transition ${
                  mode === tab ? 'bg-pine-900 text-ivory-50 shadow' : 'text-pine-900/70'
                }`}
              >
                {tab === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-crimson-500/30 bg-crimson-100 px-3.5 py-2.5 text-xs font-medium text-crimson-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-4 rounded-xl border border-pine-700/30 bg-pine-100 px-3.5 py-2.5 text-xs font-medium text-pine-900">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-pine-900">Display Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter your name"
                className="mt-1 w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-pine-700"
              />
            </div>
          )}

          {(mode !== 'reset' || resetStep === 'request') && (
            <div>
              <label className="block text-xs font-semibold text-pine-900">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your.name@gmail.com"
                className="mt-1 w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-pine-700"
              />
            </div>
          )}

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-semibold text-pine-900">Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="mt-1 w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-pine-700"
              />
            </div>
          )}

          {mode === 'reset' && resetStep === 'confirm' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-pine-900">Recovery Token</label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-pine-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-pine-900">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-ivory-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-pine-700"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-2xl bg-crimson-600 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {busy
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : resetStep === 'request'
                    ? 'Send Recovery Token'
                    : 'Update Password'}
          </button>
        </form>

        <div className="mt-5 text-center text-xs">
          {mode === 'login' ? (
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setResetStep('request');
                setError(null);
              }}
              className="font-semibold text-pine-800 hover:underline"
            >
              Forgot your password?
            </button>
          ) : mode === 'reset' ? (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="font-semibold text-pine-800 hover:underline"
            >
              Back to Sign In
            </button>
          ) : null}
        </div>
        </div>
      </div>
    </div>
  );
};
