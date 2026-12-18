import React, { useMemo } from 'react';
import { Gift, Sparkles } from 'lucide-react';

/** Drifting crystalline snowflakes (supports dark & light backgrounds gracefully). */
export const Snowfall: React.FC<{ count?: number; variant?: 'light' | 'gold' }> = ({
  count = 24,
  variant = 'gold',
}) => {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, idx) => ({
        id: idx,
        left: `${(idx * 37 + 7) % 98}%`,
        delay: `${(idx * 0.65) % 9}s`,
        duration: `${8 + (idx % 6)}s`,
        size: 10 + (idx % 10),
        isStar: idx % 4 === 0,
      })),
    [count],
  );

  const colorClass = variant === 'light' ? 'text-ivory-50/45' : 'text-gold-500/40';

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {flakes.map((f) => (
        <span
          key={f.id}
          className={`animate-snowfall absolute -top-8 select-none ${colorClass}`}
          style={{
            left: f.left,
            fontSize: `${f.size}px`,
            animationDelay: f.delay,
            animationDuration: f.duration,
          }}
        >
          {f.isStar ? (
            <svg width={f.size} height={f.size} viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 1l2.6 7.4L22 11l-7.4 2.6L12 21l-2.6-7.4L2 11l7.4-2.6L12 1z" />
            </svg>
          ) : (
            <svg
              width={f.size}
              height={f.size}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" />
              <circle cx="12" cy="12" r="2" fill="currentColor" />
            </svg>
          )}
        </span>
      ))}
    </div>
  );
};

const BULB_COLORS = ['#D4AF37', '#EF4444', '#22C55E', '#FDE68A', '#FB7185', '#E5C158'];

/** Draped evergreen wire garland with glowing Christmas bulbs. */
export const ChristmasLights: React.FC<{ count?: number }> = ({ count = 14 }) => (
  <div aria-hidden className="relative w-full overflow-hidden py-1.5">
    <svg
      className="pointer-events-none absolute inset-x-0 top-0 h-5 w-full text-pine-700/70"
      viewBox="0 0 400 20"
      preserveAspectRatio="none"
      fill="none"
    >
      <path
        d="M0 4 Q 50 16, 100 5 T 200 5 T 300 5 T 400 5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
    <div className="relative z-10 flex w-full items-start justify-between px-3 pt-1">
      {Array.from({ length: count }, (_, i) => {
        const color = BULB_COLORS[i % BULB_COLORS.length];
        const dropOffset = i % 2 === 0 ? 'mt-0.5' : 'mt-1.5';
        return (
          <div key={i} className={`flex flex-col items-center ${dropOffset}`}>
            <span className="h-1.5 w-1.5 rounded-t-sm bg-pine-950/80" />
            <span
              className="animate-twinkle inline-block h-3 w-2.5 rounded-b-full rounded-t-sm"
              style={{
                backgroundColor: color,
                boxShadow: `0 2px 12px ${color}, 0 0 5px ${color}`,
                animationDelay: `${(i * 0.27) % 2.2}s`,
              }}
            />
          </div>
        );
      })}
    </div>
  </div>
);

/** Holly sprig + crimson berries SVG corner badge. */
export const HollyCorner: React.FC<{ className?: string; flip?: boolean }> = ({
  className = '',
  flip = false,
}) => (
  <svg
    aria-hidden
    viewBox="0 0 64 64"
    className={`pointer-events-none h-11 w-11 ${flip ? '-scale-x-100' : ''} ${className}`}
    fill="none"
  >
    <path
      d="M12 46C14 33 23 23 36 20C32 30 28 38 12 46Z"
      fill="#16523E"
      stroke="#0F3D2E"
      strokeWidth="1.5"
    />
    <path
      d="M18 16C29 14 40 20 46 31C35 30 26 26 18 16Z"
      fill="#1E6B52"
      stroke="#0F3D2E"
      strokeWidth="1.5"
    />
    <circle cx="20" cy="24" r="4.2" fill="#DC2626" />
    <circle cx="27" cy="29" r="3.8" fill="#B91C1C" />
    <circle cx="24" cy="20" r="3.4" fill="#EF4444" />
    <circle cx="19" cy="22.8" r="1.1" fill="#FEE2E2" />
  </svg>
);

/** Hanging Christmas bauble ornament with gentle pendulum sway. */
export const HangingOrnament: React.FC<{
  color?: 'crimson' | 'gold' | 'pine';
  stringHeight?: number;
  delay?: string;
  className?: string;
}> = ({ color = 'crimson', stringHeight = 24, delay = '0s', className = '' }) => {
  const palette = {
    crimson: { body: '#DC2626', accent: '#FEE2E2', stripe: '#D4AF37' },
    gold: { body: '#D4AF37', accent: '#FEF6DC', stripe: '#B91C1C' },
    pine: { body: '#1E6B52', accent: '#E7F3EE', stripe: '#D4AF37' },
  }[color];

  return (
    <div
      aria-hidden
      className={`animate-ornament-sway pointer-events-none flex flex-col items-center ${className}`}
      style={{ animationDelay: delay }}
    >
      <div className="w-px bg-gold-400/70" style={{ height: stringHeight }} />
      <svg width="26" height="30" viewBox="0 0 26 30" fill="none">
        <rect x="9.5" y="1" width="7" height="4" rx="1" fill="#D4AF37" />
        <circle cx="13" cy="17" r="11" fill={palette.body} stroke="#D4AF37" strokeWidth="1.2" />
        <path
          d="M3.5 16.5C7 14.5 19 14.5 22.5 16.5"
          stroke={palette.stripe}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <ellipse cx="9" cy="12" rx="2.5" ry="4" transform="rotate(-20 9 12)" fill={palette.accent} opacity="0.45" />
      </svg>
    </div>
  );
};

/** Pine wreath emblem for festive section headers. */
export const ChristmasWreathIcon: React.FC<{ className?: string }> = ({ className = 'h-10 w-10' }) => (
  <svg aria-hidden viewBox="0 0 48 48" className={className} fill="none">
    <circle cx="24" cy="24" r="16" stroke="#16523E" strokeWidth="7" strokeDasharray="4 2" />
    <circle cx="24" cy="24" r="16" stroke="#1E6B52" strokeWidth="4" />
    <circle cx="14" cy="13" r="2.2" fill="#D4AF37" />
    <circle cx="34" cy="13" r="2.2" fill="#DC2626" />
    <circle cx="11" cy="28" r="2.2" fill="#DC2626" />
    <circle cx="37" cy="28" r="2.2" fill="#D4AF37" />
    <path d="M24 37l-5 6 5-2 5 2-5-6z" fill="#DC2626" />
    <circle cx="24" cy="36" r="3" fill="#B91C1C" stroke="#D4AF37" strokeWidth="1" />
  </svg>
);

/** Confetti & star burst emitted on gift reveal or shuffle seal. */
export const FestiveConfettiBurst: React.FC = () => {
  const pieces = useMemo(
    () =>
      Array.from({ length: 24 }, (_, idx) => {
        const angle = (idx / 24) * Math.PI * 2;
        const distance = 85 + (idx % 4) * 32;
        return {
          id: idx,
          tx: `${Math.round(Math.cos(angle) * distance)}px`,
          ty: `${Math.round(Math.sin(angle) * distance - 12)}px`,
          rot: `${(idx * 45) % 360}deg`,
          color: ['#D4AF37', '#DC2626', '#1E6B52', '#FDE68A', '#FB7185'][idx % 5],
          isStar: idx % 3 === 0,
        };
      }),
    [],
  );

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="animate-confetti-burst absolute left-1/2 top-1/2"
          style={
            {
              '--tx': p.tx,
              '--ty': p.ty,
              '--rot': p.rot,
              color: p.color,
            } as React.CSSProperties
          }
        >
          {p.isStar ? (
            <Sparkles className="h-4 w-4" />
          ) : (
            <span
              className="block h-2.5 w-2 rounded-sm"
              style={{ backgroundColor: p.color }}
            />
          )}
        </span>
      ))}
    </div>
  );
};

/** Crafted 3D-feel Christmas Gift Box with ribbon bow, lid, and burst aura. */
export const GiftBoxVisual: React.FC<{
  opened?: boolean;
  wiggle?: boolean;
  onClick?: () => void;
}> = ({ opened = false, wiggle = true, onClick }) => (
  <div className="relative mx-auto flex h-48 w-48 items-center justify-center">
    {/* Warm festive glow behind gift */}
    <div
      aria-hidden
      className="animate-festive-pulse absolute inset-3 rounded-full bg-gradient-to-tr from-gold-500/35 via-crimson-500/20 to-gold-400/35 blur-xl"
    />

    {opened && <FestiveConfettiBurst />}

    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-label={opened ? 'Opened mystery gift box' : 'Open mystery gift box'}
      className={`group relative flex h-40 w-40 flex-col items-center justify-end transition-transform duration-500 ${
        onClick ? 'cursor-pointer' : 'cursor-default'
      } ${opened ? 'scale-105' : wiggle ? 'animate-gift-wiggle hover:scale-105' : ''}`}
    >
      {/* Ribbon Bow */}
      <div
        className={`relative z-20 -mb-2 flex items-end justify-center transition-all duration-500 ${
          opened ? '-translate-y-4 -rotate-12 opacity-90' : ''
        }`}
      >
        <span className="h-6 w-8 -rotate-12 rounded-full border-4 border-gold-400 bg-gold-500/30 shadow-inner" />
        <span className="-mx-1.5 z-10 h-4 w-4 rounded-full border-2 border-gold-100 bg-gold-500 shadow" />
        <span className="h-6 w-8 rotate-12 rounded-full border-4 border-gold-400 bg-gold-500/30 shadow-inner" />
      </div>

      {/* Gift Box Lid */}
      <div
        className={`relative z-20 h-9 w-40 rounded-xl border-2 border-gold-400/80 shadow-md transition-all duration-500 ${
          opened
            ? '-translate-y-5 -rotate-12 bg-gradient-to-r from-pine-700 to-pine-800'
            : 'bg-gradient-to-r from-crimson-500 via-crimson-600 to-crimson-700'
        }`}
      >
        <span className="absolute inset-y-0 left-1/2 w-5 -translate-x-1/2 bg-gradient-to-b from-gold-400 to-gold-500" />
      </div>

      {/* Gift Box Base */}
      <div
        className={`relative z-10 flex h-28 w-36 items-center justify-center overflow-hidden rounded-b-2xl border-2 border-t-0 border-gold-500/70 shadow-2xl ${
          opened
            ? 'bg-gradient-to-b from-pine-800 to-pine-950'
            : 'bg-gradient-to-b from-crimson-600 to-crimson-700'
        }`}
      >
        <span className="absolute inset-y-0 left-1/2 w-5 -translate-x-1/2 bg-gradient-to-b from-gold-500 to-gold-600" />
        <span className="absolute inset-x-0 top-1/2 h-4 -translate-y-1/2 bg-gold-500/90" />
        <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border-2 border-gold-100/80 bg-pine-950/75 shadow-lg backdrop-blur-sm">
          {opened ? (
            <Sparkles className="h-6 w-6 text-gold-400" />
          ) : (
            <Gift className="h-6 w-6 text-gold-400" />
          )}
        </div>
      </div>
    </button>
  </div>
);
