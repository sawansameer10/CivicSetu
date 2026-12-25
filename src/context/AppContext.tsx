import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from '../utils/api';
import type { NotificationRecord, UserProfile } from '../types/civic';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

interface AppContextValue {
  user: UserProfile | null;
  authReady: boolean;
  route: string;
  navigate: (to: string) => void;
  login: (identifier: string, password: string) => Promise<UserProfile>;
  register: (payload: {
    fullName: string;
    email: string;
    mobile: string;
    password: string;
    city: string;
    state: string;
  }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  darkMode: boolean;
  toggleDarkMode: () => void;
  toasts: ToastItem[];
  pushToast: (type: ToastItem['type'], message: string) => void;
  dismissToast: (id: string) => void;
  notifications: NotificationRecord[];
  unreadCount: number;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  pendingConfirm: { options: ConfirmOptions; resolve: (val: boolean) => void } | null;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('civicsetu-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingConfirm, setPendingConfirm] = useState<{
    options: ConfirmOptions;
    resolve: (val: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('civicsetu-theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage quota
    }
  }, [darkMode]);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to.startsWith('#')) {
      const target = document.getElementById(to.slice(1));
      if (target) target.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const [pathname, hash] = to.split('#');
    const cleanPath = pathname || '/';
    if (window.location.pathname !== cleanPath) {
      window.history.pushState({}, '', cleanPath + (hash ? `#${hash}` : ''));
    }
    setRoute(cleanPath);
    if (hash) {
      setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  const pushToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await apiRequest<{
        notifications: NotificationRecord[];
        unreadCount: number;
      }>('/notifications');
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // silent if logged out
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: UserProfile | null }>('/auth/session');
      if (res.user) {
        setUser(res.user);
        await refreshNotifications();
      } else {
        setUser(null);
        setAuthToken(null);
        setNotifications([]);
        setUnreadCount(0);
      }
    } catch {
      setUser(null);
      setAuthToken(null);
      setNotifications([]);
      setUnreadCount(0);
    }
  }, [refreshNotifications]);

  useEffect(() => {
    refreshUser().finally(() => setAuthReady(true));
  }, [refreshUser]);

  // Poll notifications gently while authenticated
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => {
      void refreshNotifications();
    }, 30000);
    return () => clearInterval(timer);
  }, [user, refreshNotifications]);

  const login = useCallback(
    async (identifier: string, password: string): Promise<UserProfile> => {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      await refreshNotifications();
      pushToast('success', `Welcome back, ${res.user.fullName.split(' ')[0]}.`);
      return res.user;
    },
    [pushToast, refreshNotifications]
  );

  const register = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      mobile: string;
      password: string;
      city: string;
      state: string;
    }): Promise<UserProfile> => {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      setUser(res.user);
      await refreshNotifications();
      pushToast('success', 'Your CivicSetu account has been created.');
      return res.user;
    },
    [pushToast, refreshNotifications]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error on logout
    }
    setAuthToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
    pushToast('info', 'You have been signed out.');
    navigate('/');
  }, [navigate, pushToast]);

  const markNotificationRead = useCallback(async (id: string) => {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  }, []);

  const markAllRead = useCallback(async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      pushToast('success', 'All notifications marked as read.');
    } catch {
      pushToast('error', 'Unable to update notifications.');
    }
  }, [pushToast]);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setPendingConfirm({
        options,
        resolve: (val) => {
          setPendingConfirm(null);
          resolve(val);
        },
      });
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        authReady,
        route,
        navigate,
        login,
        register,
        logout,
        refreshUser,
        darkMode,
        toggleDarkMode: () => setDarkMode((d) => !d),
        toasts,
        pushToast,
        dismissToast,
        notifications,
        unreadCount,
        refreshNotifications,
        markNotificationRead,
        markAllRead,
        confirm,
        pendingConfirm,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
