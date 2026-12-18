import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, Gift, Home, MessageCircle, User } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { ChristmasLights, ChristmasWreathIcon, HangingOrnament, HollyCorner, Snowfall } from '../animations/ChristmasEffects';

interface AppShellProps {
  title?: string;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ title, children }) => {
  const { user } = useAuth();
  const location = useLocation();
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  useEffect(() => {
    if (!user) return;
    api
      .listNotifications(true)
      .then((items) => setUnreadNotifs(items.length))
      .catch(() => {});
  }, [user, location.pathname]);

  const navItems = [
    { to: '/dashboard', label: 'Home', icon: Home },
    { to: '/chats', label: 'Secret Chats', icon: MessageCircle },
    { to: '/notifications', label: 'Alerts', icon: Bell, badge: unreadNotifs },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="relative min-h-screen bg-ivory-50 pb-20 md:pb-0 md:pl-64">
      <Snowfall count={18} />

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-gold-500/20 bg-gradient-to-b from-pine-950 via-pine-900 to-pine-950 text-ivory-50 shadow-xl md:flex">
        <div className="h-1.5 w-full bg-candy-stripe" />
        <div className="relative border-b border-ivory-50/10 p-6">
          <HollyCorner className="absolute right-1 top-1 opacity-75" flip />
          <Link to="/dashboard" className="relative z-10 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-gold-400/50 bg-crimson-600 text-gold-400 shadow-lg">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <div className="font-serif text-lg font-bold tracking-tight">Chrisma Christi</div>
              <div className="text-xs text-gold-400">Keep the Giver a Mystery</div>
            </div>
          </Link>
        </div>

        <ChristmasLights count={8} />

        <div className="pointer-events-none relative flex justify-end gap-3 px-5 -mt-1">
          <HangingOrnament color="crimson" stringHeight={14} delay="0s" />
          <HangingOrnament color="gold" stringHeight={22} delay="0.6s" />
        </div>

        <nav className="flex-1 space-y-1.5 px-4 py-4">
          {navItems.map(({ to, label, icon: Icon, badge }) => {
            const active = location.pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition ${
                  active
                    ? 'bg-ivory-50/15 text-gold-400 shadow-sm'
                    : 'text-ivory-100/80 hover:bg-ivory-50/10 hover:text-ivory-50'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-5 w-5" />
                  {label}
                </span>
                {badge ? (
                  <span className="rounded-full bg-crimson-500 px-2 py-0.5 text-xs font-semibold text-white">
                    {badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        {user && (
          <div className="flex items-center gap-2.5 border-t border-ivory-50/10 bg-pine-950/60 p-4 text-xs text-ivory-100/80">
            <ChristmasWreathIcon className="h-7 w-7 shrink-0" />
            <div className="min-w-0 truncate">
              Signed in as <span className="font-semibold text-gold-400">{user.display_name}</span>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-20 border-b border-ivory-200 bg-pine-900 text-ivory-50 md:bg-ivory-50/90 md:text-pine-950 md:backdrop-blur">
        <div className="h-1 w-full bg-candy-stripe" />
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 md:px-8">
          <div className="flex items-center gap-2.5">
            <ChristmasWreathIcon className="h-7 w-7 md:hidden" />
            <h1 className="font-serif text-lg font-bold md:text-2xl">
              {title || 'Chrisma Christi'}
            </h1>
          </div>
          <Link
            to="/notifications"
            className="relative rounded-full p-2 hover:bg-ivory-50/10 md:hidden"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
            {unreadNotifs > 0 && (
              <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-crimson-500" />
            )}
          </Link>
        </div>
        <div className="md:hidden">
          <ChristmasLights count={12} />
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-8">{children}</main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-ivory-200 bg-ivory-50/95 px-2 py-2 backdrop-blur md:hidden">
        {navItems.map(({ to, label, icon: Icon, badge }) => {
          const active = location.pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              className={`relative flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium ${
                active ? 'text-pine-900' : 'text-pine-950/55'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'text-crimson-600' : ''}`} />
              <span>{label}</span>
              {badge ? (
                <span className="absolute right-1.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-crimson-600 px-1 text-[10px] font-bold text-white">
                  {badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
