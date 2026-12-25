import { useState } from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquare,
  Moon,
  PlusCircle,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { CivicWordmark } from './CivicBrand';
import { NotificationBell } from './NotificationBell';
import { useApp } from '../context/AppContext';

interface NavItem {
  label: string;
  path: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

function getInitials(name?: string): string {
  if (!name) return 'CS';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function PortalLayout({
  title,
  breadcrumb,
  actions,
  children,
}: {
  title: string;
  breadcrumb?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, route, navigate, logout, darkMode, toggleDarkMode, unreadCount } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isStaffOrAdmin = user?.role === 'admin' || user?.role === 'staff';

  const navGroups: NavGroup[] = isStaffOrAdmin
    ? [
        {
          heading: 'Workspace',
          items: [
            { label: 'Overview', path: '/admin', icon: LayoutDashboard },
            { label: 'All Complaints', path: '/admin/complaints', icon: ClipboardList },
            { label: 'Interactive Map', path: '/map', icon: MapIcon },
          ],
        },
        {
          heading: 'Management',
          items: [
            { label: 'Departments', path: '/admin/departments', icon: Building2 },
            ...(user?.role === 'admin'
              ? [{ label: 'Staff Management', path: '/admin/staff', icon: Users }]
              : []),
            { label: 'Analytics', path: '/admin/analytics', icon: BarChart3 },
            { label: 'User Feedback', path: '/admin/feedback', icon: MessageSquare },
          ],
        },
        {
          heading: 'Account',
          items: [
            { label: 'Notifications', path: '/notifications', icon: Bell, badge: unreadCount },
            { label: 'Settings', path: '/settings', icon: Settings },
          ],
        },
      ]
    : [
        {
          heading: 'Workspace',
          items: [
            { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
            { label: 'Report Issue', path: '/report', icon: PlusCircle },
            { label: 'My Complaints', path: '/complaints', icon: ClipboardList },
          ],
        },
        {
          heading: 'Civic Tools',
          items: [
            { label: 'Interactive Map', path: '/map', icon: MapIcon },
          ],
        },
        {
          heading: 'Account',
          items: [
            { label: 'Notifications', path: '/notifications', icon: Bell, badge: unreadCount },
            { label: 'Settings', path: '/settings', icon: Settings },
          ],
        },
      ];

  const isActive = (path: string) => {
    if (path === '/admin') return route === '/admin';
    if (path === '/dashboard') return route === '/dashboard';
    if (path === '/complaints') return route === '/complaints' || route.startsWith('/complaints/');
    return route === path;
  };

  const initials = getInitials(user?.fullName);

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0e1118] border-r border-[#e5e9f2] dark:border-[#1e2433]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#e5e9f2] dark:border-[#1e2433]">
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            navigate('/');
          }}
          className="focus-visible:outline-none"
        >
          <CivicWordmark compact />
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 rounded-lg text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f4f6fa] dark:hover:bg-[#1b2030]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4" aria-label="Portal navigation">
        {navGroups.map((group) => (
          <div key={group.heading} className="space-y-0.5">
            <p className="px-3 pb-1 text-[11px] font-medium text-[#64748b] dark:text-[#64748b]">
              {group.heading}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    navigate(item.path);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#eef2ff] text-[#4f46e5] dark:bg-[#1d2238] dark:text-[#818cf8] font-semibold'
                      : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f4f6fa] dark:hover:bg-[#161b28] hover:text-[#0f172a] dark:hover:text-[#f1f5f9] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className="px-1.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#DC5353] text-white tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#e5e9f2] dark:border-[#1e2433] space-y-1.5">
        {user && (
          <div className="px-2 py-2 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#eef2ff] dark:bg-[#1f2440] text-[#4f46e5] dark:text-[#a5b4fc] border border-[#e0e7ff] dark:border-[#2d3456] flex items-center justify-center text-xs font-bold shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate leading-tight">
                {user.fullName}
              </p>
              <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] font-mono truncate">
                {user.role === 'staff'
                  ? user.departmentName || 'Dept Staff'
                  : user.role === 'admin'
                    ? 'Administrator'
                    : `${user.city}, ${user.state}`}
              </p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => void logout()}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#64748b] dark:text-[#94a3b8] hover:text-[#dc2626] dark:hover:text-[#fca5a5] hover:bg-[#fef2f2] dark:hover:bg-[#2a1720] transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f8f9fc] dark:bg-[#0b0e14] text-[#0f172a] dark:text-[#f1f5f9] transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[82vw] h-full z-10">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0e1118]/90 backdrop-blur-md border-b border-[#e5e9f2] dark:border-[#1e2433] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation sidebar"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#0f172a] dark:text-[#f1f5f9] hover:bg-[#f4f6fa] dark:hover:bg-[#1b2030]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              {breadcrumb && (
                <p className="text-[11px] font-medium text-[#64748b] dark:text-[#64748b] truncate">
                  {breadcrumb}
                </p>
              )}
              <h1 className="font-display text-base sm:text-lg font-bold text-[#0f172a] dark:text-[#f1f5f9] truncate">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {actions}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="civic-theme-toggle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f46e5]"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {user && <NotificationBell />}
            {user && (
              <button
                type="button"
                onClick={() => navigate('/settings')}
                aria-label="Account settings"
                className="hidden sm:inline-flex w-9 h-9 rounded-full bg-[#eef2ff] dark:bg-[#1f2440] text-[#4f46e5] dark:text-[#a5b4fc] border border-[#e0e7ff] dark:border-[#2d3456] items-center justify-center text-xs font-bold hover:brightness-95 transition"
              >
                {initials}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
