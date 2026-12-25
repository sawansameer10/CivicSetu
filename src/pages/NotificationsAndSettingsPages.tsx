import { useState } from 'react';
import { Bell, CheckCheck, Moon, Sun } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';
import { formatFullDate } from '../utils/civicLogic';

export function NotificationsPage() {
  const { notifications, unreadCount, markNotificationRead, markAllRead, navigate } = useApp();

  return (
    <PortalLayout
      title="Notifications"
      breadcrumb="Account / Notification History"
      actions={
        unreadCount > 0 ? (
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4f46e5] dark:text-[#a5b4fc] border border-[#c7d2fe] dark:border-[#4f46e5] rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1f2538]"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
          </button>
        ) : undefined
      }
    >
      <div className="max-w-3xl rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="w-9 h-9 mx-auto text-[#94a3b8]" />
            <p className="mt-3 text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
              No notifications yet
            </p>
            <p className="mt-1 text-xs text-[#64748b] dark:text-[#94a3b8]">
              Updates on your submitted or assigned complaints will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#eceff5] dark:divide-[#1e2433]">
            {notifications.map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  onClick={() => {
                    void markNotificationRead(note.id);
                    if (note.complaintId) navigate(`/complaints/${note.complaintId}`);
                  }}
                  className={`w-full text-left px-6 py-4 hover:bg-[#f8f9fc] dark:hover:bg-[#1b2030] transition-colors ${
                    note.isRead ? '' : 'bg-[#eef2ff]/75 dark:bg-[#171c2a]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                        {note.title}
                        {!note.isRead && (
                          <span className="ml-2 text-[11px] font-semibold text-[#4f46e5] dark:text-[#a5b4fc]">
                            Unread
                          </span>
                        )}
                      </p>
                      <p className="mt-1 text-sm text-[#475569] dark:text-[#94a3b8]">
                        {note.message}
                      </p>
                    </div>
                    <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap shrink-0 tabular-nums">
                      {formatFullDate(note.createdAt)}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PortalLayout>
  );
}

export function SettingsPage() {
  const { user, refreshUser, darkMode, toggleDarkMode, pushToast } = useApp();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [city, setCity] = useState(user?.city || 'Bhopal');
  const [state, setState] = useState(user?.state || 'Madhya Pradesh');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    user?.notificationsEnabled !== false
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, city, state, notificationsEnabled }),
      });
      await refreshUser();
      pushToast('success', 'Settings updated.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout title="Settings" breadcrumb="Account / Preferences">
      <div className="max-w-2xl space-y-6">
        <form
          onSubmit={handleSave}
          className="p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] space-y-4"
        >
          <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
            Profile details
          </h2>
          <div>
            <label htmlFor="set-name" className="block text-xs font-semibold mb-1.5">Full Name</label>
            <input
              id="set-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-city" className="block text-xs font-semibold mb-1.5">City</label>
              <input
                id="set-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-state" className="block text-xs font-semibold mb-1.5">State</label>
              <input
                id="set-state"
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="text-xs text-[#64748b] dark:text-[#94a3b8] pt-1">
            Email: {user?.email} · Mobile: {user?.mobile} · Role: <span className="capitalize">{user?.role}</span>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#0f172a] dark:text-[#e0e7ff] pt-2">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
            />
            Receive in-app status update notifications
          </label>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] disabled:opacity-60 rounded-lg"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <div className="p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
              Appearance
            </h2>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              Switch between light default theme and dark mode.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold border border-[#e5e9f2] dark:border-[#2d354a] rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1b2030]"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {darkMode ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>
      </div>
    </PortalLayout>
  );
}
