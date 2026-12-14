import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Video, BarChart2, Settings, LogOut, Sun, Moon } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { NexusMark } from '../icons/NexusIcons';
import { MOTION_SPRINGS } from '../../utils/motion';

const NAV_LINKS = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Overview' },
  { to: '/meetings', icon: Video, label: 'Meetings' },
  { to: '/analytics', icon: BarChart2, label: 'Analytics' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export const Sidebar = () => {
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme, isMotionReduced } = useThemeStore();
  const reduced = isMotionReduced();

  return (
    <>
      {/* Desktop Left Instrument Rail (md+) */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex md:w-16 lg:w-52 h-screen fixed left-0 top-0 bg-[var(--surface-1)] border-r border-[var(--border-hairline)] z-40 flex-col justify-between py-4 px-2.5 lg:px-3"
      >
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-center lg:justify-start gap-2.5 px-1.5 min-h-[40px]">
            <NexusMark className="w-6 h-6 shrink-0 text-[var(--ink-primary)]" />
            <span className="hidden lg:inline text-[15px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
              Nexus
            </span>
          </div>

          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const Icon = link.icon;
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  aria-label={link.label}
                  className={({ isActive }) =>
                    `relative min-h-[44px] px-2.5 rounded-sm flex items-center justify-center lg:justify-start gap-3 text-[14px] font-medium transition-colors duration-[90ms] cursor-pointer ${
                      isActive
                        ? 'bg-[var(--surface-2)] text-[var(--ink-primary)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-2)]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId={reduced ? undefined : 'sidebar-active-indicator'}
                          transition={MOTION_SPRINGS.snappy}
                          className="absolute left-0 top-2 bottom-2 w-[3px] rounded-xs bg-[var(--accent-live)]"
                          aria-hidden="true"
                        />
                      )}
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="hidden lg:inline truncate">{link.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2 pt-3 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="min-h-[44px] px-2.5 rounded-sm border border-[var(--border-hairline)] bg-[var(--surface-2)] hover:border-[var(--border-control)] text-[var(--ink-primary)] flex items-center justify-center lg:justify-start gap-3 text-[13px] font-medium transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 shrink-0" aria-hidden="true" /> : <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />}
            <span className="hidden lg:inline">{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
          </button>

          <div className="flex flex-col lg:flex-row items-center lg:justify-between gap-2 lg:px-1.5 py-1.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-xs border border-[var(--border-control)] bg-[var(--surface-2)] text-[var(--ink-primary)] flex items-center justify-center font-semibold text-[13px] shrink-0"
                title={user?.name || 'User'}
              >
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="hidden lg:block min-w-0">
                <div className="text-[13px] font-medium text-[var(--ink-primary)] truncate">{user?.name}</div>
                <div className="text-[11px] font-mono text-[var(--ink-muted)] truncate">@{user?.username}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="min-w-[44px] min-h-[44px] lg:-mr-1.5 rounded-sm flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header (<768px) */}
      <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-[var(--surface-1)] border-b border-[var(--border-hairline)] z-40 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <NexusMark className="w-5 h-5 shrink-0" />
          <span className="text-[15px] font-semibold tracking-[-0.02em] truncate">Nexus</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="min-w-[44px] min-h-[44px] rounded-sm flex items-center justify-center text-[var(--ink-primary)] hover:bg-[var(--surface-2)]"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={logout}
            aria-label="Sign out"
            className="min-w-[44px] min-h-[44px] rounded-sm flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--surface-2)]"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile Bottom Navigation Rail (<768px) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-[var(--surface-1)] border-t border-[var(--border-hairline)] z-40 grid grid-cols-4 px-2"
      >
        {NAV_LINKS.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium min-h-[44px] ${
                  isActive ? 'text-[var(--ink-primary)]' : 'text-[var(--ink-muted)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 left-3 right-3 h-[2px] bg-[var(--accent-live)]" aria-hidden="true" />
                  )}
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{link.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </>
  );
};
