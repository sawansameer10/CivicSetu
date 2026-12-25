import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatRelativeDate } from '../utils/civicLogic';

export function NotificationBell() {
  const { notifications, unreadCount, markNotificationRead, markAllRead, navigate } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#e5e9f2] dark:border-[#23293a] bg-white dark:bg-[#131722] text-[#0f172a] dark:text-[#f1f5f9] hover:bg-[#f1f5f9] dark:hover:bg-[#1b2030] transition-colors"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC5353] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#e5e9f2] dark:border-[#23293a]">
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f1f5f9]">
              Notifications
            </h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#eceff5] dark:divide-[#1e2433]">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
                No notifications yet. Status updates will appear here.
              </div>
            ) : (
              notifications.slice(0, 6).map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => {
                    void markNotificationRead(note.id);
                    setOpen(false);
                    if (note.complaintId) {
                      navigate(`/complaints/${note.complaintId}`);
                    } else {
                      navigate('/notifications');
                    }
                  }}
                  className={`w-full text-left px-4 py-3 hover:bg-[#f8f9fc] dark:hover:bg-[#1b2030] transition-colors ${
                    note.isRead ? 'opacity-75' : 'bg-[#eef2ff]/70 dark:bg-[#171c2a]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
                      {note.title}
                    </span>
                    <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap shrink-0 tabular-nums">
                      {formatRelativeDate(note.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#64748b] dark:text-[#94a3b8] line-clamp-2">
                    {note.message}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-[#e5e9f2] dark:border-[#23293a] bg-[#f8f9fc] dark:bg-[#0f131d] text-center">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/notifications');
              }}
              className="text-xs font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
            >
              View full notification history
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
