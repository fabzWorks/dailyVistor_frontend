'use client';

import { Bell, LogOut, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ProjectClockControl } from '../ProjectClockControl/ProjectClockControl';
import './DashboardShell.css';

const ACCENTS = {
  blue: {
    logo: 'dashboard-shell-accents-logo',
    active: 'dashboard-shell-accents-active',
    primary: 'dashboard-shell-accents-primary',
  },
  teal: {
    logo: 'dashboard-shell-accents-logo-2',
    active: 'dashboard-shell-accents-active-2',
    primary: 'dashboard-shell-accents-primary-2',
  },
};

// Parent props come from ResidentApp (src/app/resident/page.jsx), VisitorApp (src/app/visitor/page.jsx).
export const DashboardShell = ({
  portalLabel,
  accent,
  items = [],
  activeId,
  onSelect,
  title,
  onTitleClick,
  user,
  notifCount,
  onOpenNotifications,
  onLogout,
  primaryAction,
  showingNotifications,
  pageKey,
  children,
}) => {
  const portalColors = accent === 'teal' ? ACCENTS.teal : ACCENTS.blue;
  return (
    <div className="dashboard-shell-row">
      <aside className={`dashboard-shell-aside ${showingNotifications ? 'dashboard-shell-aside-showingnotifications' : 'dashboard-shell-aside-not-showingnotifications'}`}>
        <div className="dashboard-shell-row-2">
          <div className={`dashboard-shell-row-3 ${portalColors.logo}`}>
            {/* Child props go to ShieldCheck (lucide-react). */}
            <ShieldCheck className="dashboard-shell-size-shieldcheck" />
          </div>
          <div className="dashboard-shell-panel">
            <p className="dashboard-shell-smart-visitor-text">Smart Visitor</p>
            <p className="dashboard-shell-text">{portalLabel}</p>
          </div>
        </div>

        <nav className="dashboard-shell-nav" aria-label={`${portalLabel} navigation`}>
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = activeId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`dashboard-shell-button ${
                  isActive ? portalColors.active : 'dashboard-shell-button-not-isactive'
                }`}
              >
                {/* Child props go to items[].icon from ResidentApp (src/app/resident/page.jsx) or VisitorApp (src/app/visitor/page.jsx), using lucide-react. */}
                <Icon className="dashboard-shell-size-shieldcheck" strokeWidth={isActive ? 2.5 : 2} />
                {item.label}
              </button>
            );
          })}

          {primaryAction && (
            <button
              type="button"
              onClick={primaryAction.onClick}
              aria-label={primaryAction.label}
              className={`dashboard-shell-button-2 ${portalColors.primary}`}
            >
              {/* Child props go to PlusCircle (lucide-react) from ResidentApp (src/app/resident/page.jsx). */}
              <primaryAction.icon className="dashboard-shell-size-shieldcheck" />
              <span className="dashboard-shell-desktop-action">{primaryAction.label}</span>
              <span className="dashboard-shell-mobile-action">{primaryAction.shortLabel ?? primaryAction.label}</span>
            </button>
          )}
        </nav>

        <div className="dashboard-shell-panel-2">
          <div className="dashboard-shell-row-4">
            <span className="dashboard-shell-label">
              {user.name
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('')}
            </span>
            <div className="dashboard-shell-panel-3">
              <p className="dashboard-shell-text-2">{user.name}</p>
              <p className="dashboard-shell-text-3">{user.subtitle}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="dashboard-shell-logout-button"
          >
            {/* Child props go to LogOut (lucide-react). */}
            <LogOut className="dashboard-shell-size-logout" />
            Logout
          </button>
        </div>
      </aside>

      <div className="dashboard-shell-column">
        <header className={`dashboard-shell-header ${showingNotifications ? 'dashboard-shell-header-showingnotifications' : 'dashboard-shell-aside-not-showingnotifications'}`}>
          {onTitleClick ? (
            <button type="button" onClick={onTitleClick} className="dashboard-shell-title-button">
              <span className="dashboard-shell-heading">{title}</span>
            </button>
          ) : (
            <h2 className="dashboard-shell-heading">{title}</h2>
          )}
          <div className="dashboard-shell-row-5">
            {/* Child props go to ProjectClockControl (src/global/components/ProjectClockControl/ProjectClockControl.jsx). */}
            <ProjectClockControl compact />
            <button
              type="button"
              onClick={onOpenNotifications}
              className="dashboard-shell-notifications-button"
              aria-label="Notifications"
            >
              {/* Child props go to Bell (lucide-react). */}
              <Bell className="dashboard-shell-size-bell" />
              {notifCount > 0 && (
                <span className="dashboard-shell-label-2">
                  {notifCount > 9 ? '9+' : notifCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="dashboard-shell-mobile-logout"
              aria-label="Logout"
            >
              {/* Child props go to LogOut (lucide-react). */}
              <LogOut className="dashboard-shell-size-logout" />
            </button>
          </div>
        </header>

        <main className="dashboard-shell-main">
          <div className="dashboard-shell-panel-4">
            {/* Child props go to AnimatePresence (motion/react). */}
            <AnimatePresence mode="wait">
              {/* Child props go to motion.div (motion/react). */}
              <motion.div
                key={pageKey}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="dashboard-shell-panel-5"
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
};
