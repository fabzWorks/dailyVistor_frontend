'use client';

import React from 'react';
import { Bell, LogOut, ShieldCheck } from 'lucide-react';

export interface ShellNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: string | number }>;
}

interface DashboardShellProps {
  /** "Resident" or "Service Provider" — shown under the logo. */
  portalLabel: string;
  accent: 'blue' | 'teal';
  items: ShellNavItem[];
  activeId: string | null;
  onSelect: (id: string) => void;
  title: string;
  user: { name: string; subtitle: string };
  notifCount: number;
  onOpenNotifications: () => void;
  onLogout: () => void;
  /** Optional big button under the nav (e.g. "Request a service"). */
  primaryAction?: { label: string; icon: ShellNavItem['icon']; onClick: () => void };
  children: React.ReactNode;
}

const ACCENTS = {
  blue: {
    logo: 'bg-blue-600',
    active: 'bg-blue-50 text-blue-700',
    primary: 'bg-blue-600 hover:bg-blue-700 shadow-blue-200',
  },
  teal: {
    logo: 'bg-teal-600',
    active: 'bg-teal-50 text-teal-700',
    primary: 'bg-teal-600 hover:bg-teal-700 shadow-teal-200',
  },
} as const;

/**
 * Desktop layout: fixed sidebar on the left, a slim top bar, and a wide
 * scrolling content area on the right.
 */
export const DashboardShell: React.FC<DashboardShellProps> = ({
  portalLabel, accent, items, activeId, onSelect, title, user,
  notifCount, onOpenNotifications, onLogout, primaryAction, children,
}) => {
  const a = ACCENTS[accent];
  return (
    <div className="flex h-screen w-full bg-slate-50 font-sans text-slate-900">
      {/* ------------------------------ sidebar ------------------------------ */}
      <aside className="flex w-64 flex-shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="flex items-center gap-3 px-6 py-6">
          <div className={`flex h-10 w-10 items-center justify-center rounded-xl text-white ${a.logo}`}>
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-extrabold text-slate-900">Smart Visitor</p>
            <p className="text-[11px] font-semibold text-slate-400">{portalLabel}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {items.map(item => {
            const Icon = item.icon;
            const isActive = activeId === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelect(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
                  isActive ? a.active : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.5 : 2} />
                {item.label}
              </button>
            );
          })}

          {primaryAction && (
            <button
              onClick={primaryAction.onClick}
              className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white shadow-lg transition-colors ${a.primary}`}
            >
              <primaryAction.icon className="h-5 w-5" />
              {primaryAction.label}
            </button>
          )}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <div className="flex items-center gap-3 rounded-xl px-3 py-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
              {user.name.split(' ').map(w => w[0]).slice(0, 2).join('')}
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-bold text-slate-900">{user.name}</p>
              <p className="truncate text-[11px] text-slate-400">{user.subtitle}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="mt-1 flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* ------------------------------- main -------------------------------- */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 flex-shrink-0 items-center justify-between border-b border-slate-200 bg-white px-8">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button
            onClick={onOpenNotifications}
            className="relative rounded-xl border border-slate-200 bg-white p-2.5 hover:bg-slate-50"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5 text-slate-600" />
            {notifCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                {notifCount > 9 ? '9+' : notifCount}
              </span>
            )}
          </button>
        </header>

        <main className="relative min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto h-full w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
};