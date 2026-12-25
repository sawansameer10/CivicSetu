import { useState } from 'react';
import {
  Eye,
  EyeOff,
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Sparkles,
  ShieldCheck,
  BarChart3,
  Sun,
  Moon,
} from 'lucide-react';
import { CivicWordmark } from '../components/CivicBrand';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';

const AUTH_FEATURES = [
  {
    icon: MapPin,
    title: 'Geo-Tagged Issue Reporting',
    desc: 'Auto-detect GPS coordinates, ward boundaries, and drop exact map pins in seconds.',
  },
  {
    icon: Sparkles,
    title: 'AI-Assisted Smart Triage',
    desc: 'Gemini classifies complaints, prioritizes hazards, and flags nearby duplicates.',
  },
  {
    icon: ShieldCheck,
    title: 'Transparent Resolution Tracking',
    desc: 'Follow every status update from intake review to citizen-verified completion.',
  },
  {
    icon: BarChart3,
    title: 'Ward Performance Analytics',
    desc: 'Monitor turnaround speed, department resolution rates, and citizen feedback.',
  },
];

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { navigate, darkMode, toggleDarkMode } = useApp();

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f8f9fc] dark:bg-[#0b0e14]">
      <div className="hidden lg:flex lg:col-span-6 relative flex-col justify-between p-12 bg-[#0e1120] text-white overflow-hidden border-r border-[#1e2438]">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 70% 55% at 18% 8%, rgba(99, 102, 241, 0.22), transparent 65%), radial-gradient(ellipse 55% 50% at 85% 90%, rgba(124, 58, 237, 0.14), transparent 60%)',
          }}
        />
        <div className="relative z-10">
          <button type="button" onClick={() => navigate('/')} className="focus-visible:outline-none">
            <CivicWordmark light />
          </button>
        </div>

        <div className="relative z-10 max-w-lg my-auto py-8">
          <p className="text-xs font-semibold text-[#818cf8] mb-2">
            Civic Issue &amp; Resolution Portal
          </p>
          <h2 className="font-display text-4xl font-bold tracking-tight leading-[1.15] text-white">
            A focused workspace for responsive cities.
          </h2>
          <p className="mt-3 text-sm text-[#94a3b8] leading-relaxed">
            Bring citizen reporting, interactive maps, smart routing, and municipal resolution
            tracking together in one calm, transparent interface.
          </p>

          <div className="mt-8 space-y-3">
            {AUTH_FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 p-4 rounded-xl bg-[#14182b]/85 border border-[#232942]"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#1f2647] text-[#a5b4fc] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#f1f5f9] leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#94a3b8] leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 text-xs text-[#64748b]">
          &copy; 2026 CivicSetu Municipal Portal · Connecting Citizens. Building Better Cities.
        </div>
      </div>

      <div className="lg:col-span-6 relative flex flex-col justify-between px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to home
          </button>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            className="civic-theme-toggle"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="lg:hidden mb-6">
            <CivicWordmark />
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold text-[#0f172a] dark:text-[#f1f5f9]">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-[#64748b] dark:text-[#94a3b8]">{subtitle}</p>
          <div className="mt-6 p-6 rounded-2xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_24px_-10px_rgba(15,23,42,0.07)]">
            {children}
          </div>
        </div>

        <p className="text-center text-xs text-[#64748b] dark:text-[#64748b]">
          Transparent municipal grievance workflow powered by OpenStreetMap &amp; AI triage.
        </p>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login, navigate } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter your email or mobile number and password.');
      return;
    }
    setLoading(true);
    try {
      const user = await login(identifier.trim(), password);
      navigate(user.role === 'admin' || user.role === 'staff' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Sign in to CivicSetu"
      subtitle="Use your registered email or mobile number to access your portal."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-identifier" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
            Email or Mobile Number
          </label>
          <input
            id="login-identifier"
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="name@example.in or 9845012345"
            autoComplete="username"
            className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#252b3d] bg-white dark:bg-[#0e1118] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff]">
              Password
            </label>
            <button
              type="button"
              onClick={() => navigate('/forgot-password')}
              className="text-xs font-medium text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#252b3d] bg-white dark:bg-[#0e1118] pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
            />
            <button
              type="button"
              onClick={() => setShowPw((s) => !s)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white"
            >
              {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {error && (
          <p className="text-xs font-medium text-[#DC5353] dark:text-[#FFA8A8]" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] disabled:opacity-60 rounded-lg transition-colors"
        >
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <p className="mt-6 text-sm text-center text-[#64748b] dark:text-[#94a3b8]">
        New citizen on CivicSetu?{' '}
        <button
          type="button"
          onClick={() => navigate('/register')}
          className="font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
        >
          Create an account
        </button>
      </p>

      {/* Clearly labeled development-only quick fill helper */}
      <div className="mt-8 pt-6 border-t border-[#e5e9f2] dark:border-[#23293a]">
        <p className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">
          Development demo accounts (password: CivicSetu@2026)
        </p>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            { label: 'Citizen', email: 'sameer.sawan@demo.in' },
            { label: 'Dept Staff', email: 'roads.staff@civicsetu.gov.in' },
            { label: 'Admin', email: 'admin@civicsetu.gov.in' },
          ].map((acct) => (
            <button
              key={acct.email}
              type="button"
              onClick={() => {
                setIdentifier(acct.email);
                setPassword('CivicSetu@2026');
              }}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-[#e5e9f2] dark:border-[#252b3d] bg-white dark:bg-[#0e1118] text-[#0f172a] dark:text-[#e0e7ff] hover:bg-[#eef2ff] dark:hover:bg-[#1f2538] transition-colors"
            >
              Fill {acct.label}
            </button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register, navigate } = useApp();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    confirmPassword: '',
    city: 'Bhopal',
    state: 'Madhya Pradesh',
  });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!/^[+\d\s-]{10,15}$/.test(form.mobile.trim())) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        mobile: form.mobile.trim(),
        password: form.password,
        city: form.city.trim(),
        state: form.state.trim(),
      });
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create a citizen account"
      subtitle="Join CivicSetu to report infrastructure issues and track resolutions in your ward."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reg-name" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
            Full Name
          </label>
          <input
            id="reg-name"
            type="text"
            value={form.fullName}
            onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
            placeholder="Riya Deshpande"
            className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#252b3d] bg-white dark:bg-[#0e1118] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="riya@example.in"
              className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#252b3d] bg-white dark:bg-[#0e1118] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
            />
          </div>
          <div>
            <label htmlFor="reg-mobile" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
              Mobile Number
            </label>
            <input
              id="reg-mobile"
              type="tel"
              value={form.mobile}
              onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
              placeholder="9876543210"
              className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#252b3d] bg-white dark:bg-[#0e1118] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="reg-city" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
              City
            </label>
            <input
              id="reg-city"
              type="text"
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
              className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#252b3d] bg-white dark:bg-[#0e1118] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
            />
          </div>
          <div>
            <label htmlFor="reg-state" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
              State
            </label>
            <input
              id="reg-state"
              type="text"
              value={form.state}
              onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
              className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#252b3d] bg-white dark:bg-[#0e1118] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="reg-password" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPw ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="Min 8 characters"
                className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#252b3d] bg-white dark:bg-[#0e1118] pl-3.5 pr-9 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748b] dark:text-[#94a3b8]"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type={showPw ? 'text' : 'password'}
              value={form.confirmPassword}
              onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))}
              placeholder="Re-enter password"
              className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#252b3d] bg-white dark:bg-[#0e1118] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
            />
          </div>
        </div>

        {error && (
          <p className="text-xs font-medium text-[#DC5353] dark:text-[#FFA8A8]" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] disabled:opacity-60 rounded-lg transition-colors"
        >
          {loading ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      <p className="mt-6 text-sm text-center text-[#64748b] dark:text-[#94a3b8]">
        Already registered?{' '}
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
        >
          Sign in
        </button>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { navigate } = useApp();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email address associated with your CivicSetu account."
    >
      {message ? (
        <div className="p-5 rounded-xl bg-[#eef2ff] dark:bg-[#131722] border border-[#c7d2fe] dark:border-[#23293a]">
          <CheckCircle2 className="w-6 h-6 text-[#21976B]" />
          <p className="mt-2 text-sm text-[#0f172a] dark:text-[#e0e7ff] leading-relaxed">
            {message}
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="mt-4 text-sm font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
          >
            Return to sign in
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="forgot-email" className="block text-xs font-semibold text-[#0f172a] dark:text-[#e0e7ff] mb-1.5">
              Email Address
            </label>
            <input
              id="forgot-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.in"
              className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#252b3d] bg-white dark:bg-[#0e1118] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
            />
          </div>
          {error && (
            <p className="text-xs font-medium text-[#DC5353] dark:text-[#FFA8A8]" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] disabled:opacity-60 rounded-lg transition-colors"
          >
            {loading ? 'Submitting...' : 'Send Reset Link'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
