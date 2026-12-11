import React, { useState } from 'react';
import { Bell, Menu, Moon, Sun } from 'lucide-react';
import { useRaksha } from '@/src/context/RakshaContext';
import { NAV_ITEMS } from './Sidebar';
import { NotificationDrawer } from '@/src/components/common/NotificationDrawer';

interface TopHeaderProps {
  onOpenMobileMenu: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ onOpenMobileMenu }) => {
  const {
    activeModule,
    modelStatus,
    isLiveCameraActive,
    notifications,
    settings,
    updateSettings,
  } = useRaksha();
  const [notifOpen, setNotifOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeModule);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const modelLabel =
    modelStatus === 'ready'
      ? 'Vision Model Ready'
      : modelStatus === 'loading'
      ? 'Loading Vision Model...'
      : modelStatus === 'error'
      ? 'Model Load Error'
      : 'Vision Model Standby';

  return (
    <header className="sticky top-0 z-30 h-15 bg-[#F7F8FA]/90 dark:bg-[#0C0D10]/90 backdrop-blur-md border-b border-zinc-200/80 dark:border-white/[0.07] px-4 lg:px-8 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-white/[0.1] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
            {currentNav?.group ?? 'Workspace'}
          </span>
          <span className="hidden sm:inline text-zinc-300 dark:text-zinc-700" aria-hidden="true">
            /
          </span>
          <h1 className="font-display text-[15px] font-semibold text-zinc-900 dark:text-zinc-100 truncate">
            {currentNav?.label ?? 'Command Center'}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div className="hidden md:flex items-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400 mr-1">
          <span>{modelLabel}</span>
          <span aria-hidden="true">·</span>
          <span className={isLiveCameraActive ? 'text-emerald-500 font-medium' : ''}>
            {isLiveCameraActive ? 'Camera Live' : 'Camera Off'}
          </span>
        </div>

        <button
          type="button"
          onClick={() =>
            updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
          }
          aria-label="Toggle color theme"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200/80 dark:border-white/[0.09] bg-white dark:bg-[#14161B] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
        >
          {settings.theme === 'dark' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="Open notifications"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-200/80 dark:border-white/[0.09] bg-white dark:bg-[#14161B] px-3 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
          >
            <Bell className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Alerts</span>
            {unreadCount > 0 && (
              <span className="font-mono tabular-nums text-amber-500 font-semibold">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && <NotificationDrawer onClose={() => setNotifOpen(false)} />}
        </div>
      </div>
    </header>
  );
};
