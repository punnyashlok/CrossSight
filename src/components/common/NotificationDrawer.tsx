import React from 'react';
import { CheckCheck, Trash2, X } from 'lucide-react';
import { useRaksha } from '@/src/context/RakshaContext';
import { formatDateTime } from '@/src/utils/formatters';

interface NotificationDrawerProps {
  onClose: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({ onClose }) => {
  const {
    notifications,
    markAllNotificationsRead,
    clearNotifications,
    setActiveModule,
  } = useRaksha();

  return (
    <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-zinc-200/90 dark:border-white/[0.1] bg-white dark:bg-[#16181E] shadow-2xl z-50 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.07]">
        <span className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Safety Alerts
        </span>
        <div className="flex items-center gap-1.5">
          {notifications.length > 0 && (
            <>
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Read
              </button>
              <button
                type="button"
                onClick={clearNotifications}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs text-zinc-600 dark:text-zinc-300 hover:text-red-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="max-h-80 overflow-y-auto divide-y divide-zinc-200/80 dark:divide-white/[0.06]">
        {notifications.length === 0 ? (
          <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            No alerts yet. High-risk events detected during camera or video analysis will appear here.
          </div>
        ) : (
          notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveModule(item.module);
                onClose();
              }}
              className={`w-full text-left px-4 py-3 hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-colors ${
                item.read ? 'opacity-65' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className={`font-semibold ${
                    item.level === 'HIGH'
                      ? 'text-red-500 dark:text-red-400'
                      : item.level === 'MEDIUM'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-teal-600 dark:text-teal-400'
                  }`}
                >
                  {item.title}
                </span>
                <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {formatDateTime(item.timestamp)}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300 line-clamp-2">
                {item.message}
              </p>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
