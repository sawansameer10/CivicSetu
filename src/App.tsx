import { AppProvider, useApp } from './context/AppContext';
import { ToastHost, ConfirmDialog } from './components/ToastAndConfirm';
import { LandingPage } from './pages/LandingPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { CitizenDashboard } from './pages/CitizenDashboard';
import { ReportIssuePage } from './pages/ReportIssuePage';
import { MyComplaintsPage } from './pages/MyComplaintsPage';
import { ComplaintDetailPage } from './pages/ComplaintDetailPage';
import { InteractiveMapPage } from './pages/InteractiveMapPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminComplaintsPage } from './pages/AdminComplaintsPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { StaffManagementPage } from './pages/StaffManagementPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { FeedbackPage } from './pages/FeedbackPage';
import { NotificationsPage, SettingsPage } from './pages/NotificationsAndSettingsPages';

function AppRouter() {
  const { route, user, authReady } = useApp();

  if (!authReady && route !== '/' && route !== '/map') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8f9fc] dark:bg-[#0b0e14]">
        <p className="text-sm font-medium text-[#64748b] dark:text-[#94a3b8]">Loading CivicSetu...</p>
      </div>
    );
  }

  // Public routes
  if (route === '/' || route === '') return <LandingPage />;
  if (route === '/map') return <InteractiveMapPage />;
  if (route === '/login') {
    if (user) {
      return user.role === 'admin' || user.role === 'staff' ? (
        <AdminDashboard />
      ) : (
        <CitizenDashboard />
      );
    }
    return <LoginPage />;
  }
  if (route === '/register') return <RegisterPage />;
  if (route === '/forgot-password') return <ForgotPasswordPage />;

  // Protected routes require authentication
  if (!user) return <LoginPage />;

  const isStaffOrAdmin = user.role === 'admin' || user.role === 'staff';
  const isAdmin = user.role === 'admin';

  if (route === '/dashboard') return <CitizenDashboard />;
  if (route === '/report') return <ReportIssuePage />;
  if (route === '/complaints') return <MyComplaintsPage />;
  if (route.startsWith('/complaints/')) {
    const id = route.slice('/complaints/'.length).split('/')[0];
    return <ComplaintDetailPage complaintId={id} />;
  }
  if (route === '/notifications') return <NotificationsPage />;
  if (route === '/settings') return <SettingsPage />;

  // Admin / Staff routes
  if (route === '/admin') {
    return isStaffOrAdmin ? <AdminDashboard /> : <CitizenDashboard />;
  }
  if (route === '/admin/complaints') {
    return isStaffOrAdmin ? <AdminComplaintsPage /> : <MyComplaintsPage />;
  }
  if (route === '/admin/departments') {
    return isStaffOrAdmin ? <DepartmentsPage /> : <CitizenDashboard />;
  }
  if (route === '/admin/staff') {
    return isAdmin ? <StaffManagementPage /> : isStaffOrAdmin ? <AdminDashboard /> : <CitizenDashboard />;
  }
  if (route === '/admin/analytics') {
    return isStaffOrAdmin ? <AnalyticsPage /> : <CitizenDashboard />;
  }
  if (route === '/admin/feedback') {
    return isStaffOrAdmin ? <FeedbackPage /> : <CitizenDashboard />;
  }

  return <LandingPage />;
}

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
      <ToastHost />
      <ConfirmDialog />
    </AppProvider>
  );
}
