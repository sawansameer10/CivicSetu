import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Droplets,
  Hammer,
  Lamp,
  MapPin,
  Menu,
  Moon,
  Route,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Waves,
  X,
  Zap,
  BarChart3,
  Clock,
  CheckCircle2,
  Mail,
  Phone,
  HelpCircle,
} from 'lucide-react';
import { CivicWordmark } from '../components/CivicBrand';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';
import type { IssueCategory, PublicStats } from '../types/civic';

const HERO_IMAGE = '/src/assets/images/hero_smart_city_1798212884701.jpg';

const CATEGORY_CARDS: Array<{
  name: IssueCategory;
  desc: string;
  icon: typeof Route;
}> = [
  { name: 'Road Damage / Potholes', desc: 'Cracked asphalt, potholes, and damaged dividers.', icon: Route },
  { name: 'Water Supply', desc: 'Pipeline bursts, low pressure, and valve leaks.', icon: Droplets },
  { name: 'Sewage and Drainage', desc: 'Clogged drains, open manholes, and waterlogging.', icon: Waves },
  { name: 'Waste Management', desc: 'Overflowing bins, missed pickup, and illegal dumping.', icon: Trash2 },
  { name: 'Street Lighting', desc: 'Unlit avenues, broken LED poles, and flickering lamps.', icon: Lamp },
  { name: 'Electricity', desc: 'Low-hanging cables, transformer faults, and outages.', icon: Zap },
  { name: 'Public Infrastructure', desc: 'Footpaths, parks, bus shelters, and civic signage.', icon: Building2 },
  { name: 'Other', desc: 'Neighborhood safety and inter-department requests.', icon: HelpCircle },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Report an Issue',
    body: 'Describe the problem, attach a photograph, and drop a pin on the interactive city map in under two minutes.',
  },
  {
    step: '02',
    title: 'Authorities Review',
    body: 'Municipal officers verify the submission with AI-assisted category routing, urgency suggestions, and duplicate checks.',
  },
  {
    step: '03',
    title: 'Department Takes Action',
    body: 'The complaint is assigned to the responsible department and field engineer with transparent status updates at each step.',
  },
  {
    step: '04',
    title: 'Issue Gets Resolved',
    body: 'Citizens receive resolution alerts, verify the repair on the ground, and submit a 1–5 star satisfaction rating.',
  },
];

const DEMO_TESTIMONIALS = [
  {
    quote:
      'A leaking main valve near our block flooded the sidewalk every morning. After reporting it with a photo, Water Supply replaced the gasket within two days.',
    name: 'Sameer Sawan',
    role: 'Resident, MP Nagar (Demo Content)',
  },
  {
    quote:
      'Having ward-wise resolution analytics and duplicate alerts inside one dashboard cut our morning complaint triage time nearly in half.',
    name: 'Meera Kulkarni',
    role: 'Municipal Commissioner Office (Demo Content)',
  },
  {
    quote:
      'Streetlight outages used to take weeks of phone follow-ups. Watching the status move from Assigned to Resolved made the entire process accountable.',
    name: 'Ananya Rao',
    role: 'Civic Volunteer, Kolar Road (Demo Content)',
  },
];

export function LandingPage() {
  const { user, navigate, darkMode, toggleDarkMode, pushToast } = useApp();
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSent, setContactSent] = useState(false);
  const [contactError, setContactError] = useState('');

  useEffect(() => {
    apiRequest<PublicStats>('/public/stats')
      .then((data) => setStats(data))
      .catch(() => {
        // Keep stats null if unreachable
      });
  }, []);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    if (contactForm.name.trim().length < 2) {
      setContactError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactForm.email.trim())) {
      setContactError('Please enter a valid email address.');
      return;
    }
    if (contactForm.message.trim().length < 10) {
      setContactError('Please include at least 10 characters in your message.');
      return;
    }

    setContactSubmitting(true);
    try {
      await apiRequest('/contact', {
        method: 'POST',
        body: JSON.stringify(contactForm),
      });
      setContactSent(true);
      setContactForm({ name: '', email: '', subject: '', message: '' });
      pushToast('success', 'Message received by the CivicSetu support desk.');
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setContactSubmitting(false);
    }
  };

  const dashboardTarget =
    user?.role === 'admin' || user?.role === 'staff' ? '/admin' : '/dashboard';

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0b0e14] text-[#0f172a] dark:text-[#f1f5f9] transition-colors duration-200">
      {/* Top Bar Contract: 3 clean single-line zones */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#0e1118]/90 backdrop-blur-md border-b border-[#e5e9f2] dark:border-[#23293a] shadow-[0_1px_12px_-4px_rgba(21,143,98,0.1)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f46e5] dark:focus-visible:ring-[#a5b4fc] rounded-lg"
          >
            <CivicWordmark />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#334155] dark:text-[#94a3b8]">
            <a
              href="#about"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-[#4f46e5] dark:hover:text-[#a5b4fc] transition-colors whitespace-nowrap shrink-0"
            >
              About
            </a>
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-[#4f46e5] dark:hover:text-[#a5b4fc] transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-[#4f46e5] dark:hover:text-[#a5b4fc] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="/map"
              onClick={(e) => {
                e.preventDefault();
                navigate('/map');
              }}
              className="hover:text-[#4f46e5] dark:hover:text-[#a5b4fc] transition-colors whitespace-nowrap shrink-0"
            >
              Live Map
            </a>
            <a
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-[#4f46e5] dark:hover:text-[#a5b4fc] transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="civic-theme-toggle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f46e5] dark:focus-visible:ring-[#a5b4fc]"
            >
              {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>
            <button
              type="button"
              onClick={() => navigate(user ? dashboardTarget : '/login')}
              className="civic-btn-primary px-4 py-2 text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f46e5] dark:focus-visible:ring-[#a5b4fc] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#162033]"
            >
              {user ? 'Open Portal' : 'Sign In'}
            </button>
          </div>

          <div className="flex md:hidden items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="civic-theme-toggle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f46e5] dark:focus-visible:ring-[#a5b4fc]"
            >
              {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="p-2.5 rounded-xl text-[#0f172a] dark:text-[#f1f5f9] hover:bg-[#eef2ff] dark:hover:bg-[#334155] border border-[#e5e9f2] dark:border-[#2d354a]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#e5e9f2] dark:border-[#23293a] bg-white dark:bg-[#0e1118] px-4 py-4 space-y-2 shadow-lg">
            {[
              { label: 'About', target: '#about' },
              { label: 'Features', target: '#features' },
              { label: 'How It Works', target: '#how-it-works' },
              { label: 'Live Map', target: '/map' },
              { label: 'Contact', target: '#contact' },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (item.target.startsWith('#')) {
                    document.getElementById(item.target.slice(1))?.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    navigate(item.target);
                  }
                }}
                className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#0f172a] dark:text-[#f1f5f9] rounded-xl hover:bg-[#EEF9F3] dark:hover:bg-[#334155]"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-3 border-t border-[#e5e9f2] dark:border-[#23293a] flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(user ? dashboardTarget : '/login');
                }}
                className="civic-btn-primary flex-1 py-2.5 text-sm font-semibold rounded-xl"
              >
                {user ? 'Open Portal' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/register');
                }}
                className="civic-btn-secondary flex-1 py-2.5 text-sm font-semibold rounded-xl"
              >
                Register
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Split Section */}
      <section id="about" className="civic-hero-surface border-b border-[#e0e7ff] dark:border-[#23293a]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-[#4f46e5] dark:text-[#a5b4fc]">
                Connecting Citizens. Building Better Cities.
              </p>
              <h1
                className="mt-3 font-display font-extrabold tracking-tight text-[#0f172a] dark:text-[#f1f5f9] leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4.1vw, 3.6rem)', textWrap: 'balance' }}
              >
                Your City. Your Voice. Our Responsibility.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-[#334155] dark:text-[#94a3b8] leading-relaxed max-w-xl">
                CivicSetu bridges residents and municipal departments on one transparent platform.
                Report potholes, water leaks, streetlight outages, or sanitation issues with live
                map pins and track every action from submission to verified resolution.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate(user ? '/report' : '/register')}
                  className="civic-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f46e5] dark:focus-visible:ring-[#a5b4fc] focus-visible:ring-offset-2"
                >
                  Report an Issue
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate(user ? dashboardTarget : '/login')}
                  className="civic-btn-secondary inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f46e5] dark:focus-visible:ring-[#a5b4fc]"
                >
                  Explore Dashboard
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[#64748b] dark:text-[#94a3b8]">
                <span>Public accountability</span>
                <span aria-hidden="true">·</span>
                <span>AI-assisted routing</span>
                <span aria-hidden="true">·</span>
                <span>Live ward tracking</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-2xl overflow-hidden border-2 border-white dark:border-[#2d354a] bg-[#e0e7ff] dark:bg-[#131722] shadow-[0_20px_50px_-24px_rgba(21,143,98,0.35)]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Modern green sustainable Indian smart city boulevard with solar street lamps and civic plaza"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#4f46e5] to-[#0f172a] text-white">
                    <Building2 className="w-12 h-12 mb-3 opacity-80" />
                    <p className="font-display text-xl font-bold">CivicSetu Smart City Portal</p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0f172a]/80 via-[#0f172a]/30 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4 text-white">
                  <div>
                    <p className="text-xs font-medium text-[#e0e7ff]">Unified Municipal Network</p>
                    <p className="text-sm font-semibold">Live grievance intake & field dispatch</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/map')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/95 text-[#0f172a] text-xs font-semibold hover:bg-[#eef2ff] transition-colors whitespace-nowrap shrink-0 shadow-sm"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#4f46e5]" />
                    View City Map
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Live Stats Strip directly below hero split */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-px rounded-2xl overflow-hidden bg-[#e2e8f0] dark:bg-[#3b4b63] border border-[#cbd5e1] dark:border-[#2a3147] shadow-[0_10px_28px_-16px_rgba(21,143,98,0.22)]">
            {[
              { label: 'Total Reports', value: stats ? String(stats.totalReports) : '—', sub: 'Logged in CivicSetu' },
              { label: 'Issues Resolved', value: stats ? String(stats.issuesResolved) : '—', sub: 'Verified completions' },
              { label: 'Active Issues', value: stats ? String(stats.activeIssues) : '—', sub: 'In review or progress' },
              { label: 'Participating Citizens', value: stats ? String(stats.participatingCitizens) : '—', sub: 'Registered residents' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-white dark:bg-[#131722] px-6 py-5 hover:bg-[#f8f9fc] dark:hover:bg-[#334155] transition-colors"
              >
                <p className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">{stat.label}</p>
                <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-[#64748b] dark:text-[#94a3b8]">{stat.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-white dark:bg-[#0e1118]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a] dark:text-[#f1f5f9]">
              How CivicSetu works
            </h2>
            <p className="mt-3 text-base text-[#475569] dark:text-[#94a3b8]">
              Every grievance follows an auditable four-stage resolution lifecycle visible to both
              citizens and municipal supervisors.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="civic-card civic-card-hover p-6 rounded-2xl"
              >
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#e0e7ff] dark:bg-[#1f2440] font-mono text-xs font-bold text-[#4f46e5] dark:text-[#c7d2fe] tabular-nums">
                  {item.step}
                </span>
                <h3 className="mt-4 text-lg font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Civic Issue Categories */}
      <section className="civic-section-mint border-y border-[#e0e7ff] dark:border-[#23293a]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a] dark:text-[#f1f5f9]">
                Civic issue categories
              </h2>
              <p className="mt-2 text-base text-[#475569] dark:text-[#94a3b8]">
                Direct routing across eight core municipal service areas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/map')}
              className="text-sm font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:text-[#0f172a] dark:hover:text-[#e0e7ff] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              Browse live map by category
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CATEGORY_CARDS.map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => navigate(user ? '/report' : '/register')}
                  className="civic-card civic-card-hover group text-left p-5 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f46e5] dark:focus-visible:ring-[#a5b4fc]"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#e0e7ff] dark:bg-[#1f2440] text-[#4f46e5] dark:text-[#c7d2fe] group-hover:bg-[#4f46e5] group-hover:text-white dark:group-hover:bg-[#6366f1] dark:group-hover:text-[#ffffff] transition-colors flex items-center justify-center">
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-[#0f172a] dark:text-[#f1f5f9] group-hover:text-[#4f46e5] dark:group-hover:text-[#a5b4fc] transition-colors">
                    {cat.name}
                  </h3>
                  <p className="mt-1.5 text-xs text-[#64748b] dark:text-[#94a3b8] leading-relaxed">
                    {cat.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Features Asymmetric Bento Grid */}
      <section id="features" className="bg-white dark:bg-[#0e1118]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a] dark:text-[#f1f5f9]">
              Built for accountable city governance
            </h2>
            <p className="mt-2 text-base text-[#475569] dark:text-[#94a3b8]">
              From AI-assisted intake triage to citizen-verified resolution metrics, every tool is
              designed for clarity and speed.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 p-7 rounded-2xl bg-gradient-to-br from-[#FFFFFF] via-[#f8fafc] to-[#eef2ff] dark:from-[#171c2a] dark:via-[#131722] dark:to-[#131722] border border-[#e5e9f2] dark:border-[#23293a] shadow-[0_4px_16px_rgba(15,23,42,0.05)]">
              <div className="w-10 h-10 rounded-xl bg-[#e0e7ff] dark:bg-[#1f2440] text-[#4f46e5] dark:text-[#c7d2fe] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="mt-4 text-xl font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                AI-assisted classification and duplicate checks
              </h3>
              <p className="mt-2 text-sm text-[#475569] dark:text-[#94a3b8] max-w-xl leading-relaxed">
                Incoming descriptions are analyzed through Gemini to suggest the right department,
                flag urgent safety hazards, detect potential duplicates nearby, and summarize details
                for officers. Final verification and rejection always remain with human staff.
              </p>
            </div>

            <div className="p-7 rounded-2xl bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] dark:from-[#4f46e5] dark:to-[#7c3aed] text-white border border-[#4f46e5] dark:border-[#818cf8] shadow-[0_14px_30px_-14px_rgba(79,70,229,0.45)]">
              <div className="w-10 h-10 rounded-xl bg-white/15 text-white flex items-center justify-center">
                <MapPin className="w-5 h-5" />
              </div>
              <h3 className="mt-4 text-xl font-bold">Interactive OpenStreetMap view</h3>
              <p className="mt-2 text-sm text-[#e0e7ff] leading-relaxed">
                Pin exact coordinates automatically or drag the marker on the map. Color-coded pins
                distinguish urgent, pending, in-progress, and resolved issues citywide.
              </p>
            </div>

            <div className="p-7 rounded-2xl bg-[#eef2ff] dark:bg-[#131722] border border-[#cbd5e1] dark:border-[#2d354a]">
              <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#1f2440] text-[#4f46e5] dark:text-[#c7d2fe] border border-[#e5e9f2] dark:border-transparent flex items-center justify-center">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h3 className="mt-4 text-xl font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                Area Performance Index
              </h3>
              <p className="mt-2 text-sm text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                Each ward is scored dynamically using resolution rate (50%), turnaround speed (25%),
                and verified citizen ratings (25%).
              </p>
            </div>

            <div className="lg:col-span-2 p-7 rounded-2xl bg-gradient-to-br from-[#FFFFFF] to-[#f1f5f9] dark:from-[#171c2a] dark:to-[#131722] border border-[#cbd5e1] dark:border-[#2d354a]">
              <div className="flex flex-wrap gap-6 sm:gap-12">
                <div className="flex-1 min-w-[200px]">
                  <div className="w-10 h-10 rounded-xl bg-[#e0e7ff] dark:bg-[#1f2440] text-[#4f46e5] dark:text-[#c7d2fe] flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h3 className="mt-4 text-xl font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                    Role-based municipal workflow
                  </h3>
                  <p className="mt-2 text-sm text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                    Citizens see and rate only their own reports. Department engineers manage their
                    assigned queues, while administrators oversee staffing, verification, and audit
                    history.
                  </p>
                </div>
                <div className="flex flex-col justify-center gap-3 text-sm border-t sm:border-t-0 sm:border-l border-[#cbd5e1] dark:border-[#2d354a] pt-4 sm:pt-0 sm:pl-8 min-w-[210px]">
                  <div className="flex items-center gap-2.5 text-[#0f172a] dark:text-[#f1f5f9] font-medium">
                    <Clock className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc]" />
                    <span className="tabular-nums">
                      Avg resolution: {stats ? `${stats.avgResolutionHours} hrs` : 'Tracked live'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-[#0f172a] dark:text-[#f1f5f9] font-medium">
                    <CheckCircle2 className="w-4 h-4 text-[#1E9E6E] dark:text-[#a5b4fc]" />
                    <span className="tabular-nums">
                      Satisfaction: {stats && stats.satisfactionRate > 0 ? `${stats.satisfactionRate}%` : 'Citizen-verified'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-[#0f172a] dark:text-[#f1f5f9] font-medium">
                    <Hammer className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc]" />
                    <span>7 specialized municipal units</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Demo Testimonials */}
      <section className="civic-section-mint border-y border-[#e0e7ff] dark:border-[#23293a]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a] dark:text-[#f1f5f9]">
                Community impact voices
              </h2>
              <p className="mt-1.5 text-sm text-[#64748b] dark:text-[#94a3b8]">
                Representative demo stories illustrating citizen and municipal staff workflows.
              </p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {DEMO_TESTIMONIALS.map((t) => (
              <blockquote
                key={t.name}
                className="civic-card civic-card-hover p-6 rounded-2xl flex flex-col justify-between"
              >
                <p className="text-sm text-[#0f172a] dark:text-[#f1f5f9] leading-relaxed">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <footer className="mt-5 pt-4 border-t border-[#e0e7ff] dark:border-[#23293a]">
                  <p className="text-sm font-bold text-[#0f172a] dark:text-[#f1f5f9]">{t.name}</p>
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">{t.role}</p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="bg-white dark:bg-[#0e1118]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a] dark:text-[#f1f5f9]">
                Get in touch with the civic helpdesk
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                Have questions about deploying CivicSetu for your municipality or need assistance
                with an existing complaint? Send our team a note.
              </p>
              <div className="mt-8 space-y-4 text-sm">
                <div className="flex items-center gap-3 text-[#0f172a] dark:text-[#f1f5f9]">
                  <div className="w-8 h-8 rounded-lg bg-[#e0e7ff] dark:bg-[#1f2440] text-[#4f46e5] dark:text-[#c7d2fe] flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <span>helpdesk@civicsetu.gov.in</span>
                </div>
                <div className="flex items-center gap-3 text-[#0f172a] dark:text-[#f1f5f9]">
                  <div className="w-8 h-8 rounded-lg bg-[#e0e7ff] dark:bg-[#1f2440] text-[#4f46e5] dark:text-[#c7d2fe] flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <span className="tabular-nums">1800-425-0199 (Mon–Sat, 8 AM – 8 PM)</span>
                </div>
                <div className="flex items-center gap-3 text-[#0f172a] dark:text-[#f1f5f9]">
                  <div className="w-8 h-8 rounded-lg bg-[#e0e7ff] dark:bg-[#1f2440] text-[#4f46e5] dark:text-[#c7d2fe] flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <span>Civic Governance Center, Bhopal, Madhya Pradesh</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              {contactSent ? (
                <div className="p-8 rounded-2xl bg-[#EEF9F3] dark:bg-[#131722] border border-[#c7d2fe] dark:border-[#2d354a]">
                  <CheckCircle2 className="w-8 h-8 text-[#1E9E6E] dark:text-[#a5b4fc]" />
                  <h3 className="mt-3 text-lg font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                    Thank you for reaching out
                  </h3>
                  <p className="mt-1.5 text-sm text-[#475569] dark:text-[#94a3b8]">
                    Your message has been logged with the CivicSetu support desk. We will respond
                    to your email shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => setContactSent(false)}
                    className="mt-4 text-sm font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleContactSubmit}
                  className="p-6 sm:p-8 rounded-2xl bg-[#eef2ff] dark:bg-[#131722] border border-[#cbd5e1] dark:border-[#2d354a] space-y-4 shadow-[0_8px_24px_-16px_rgba(21,143,98,0.16)]"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-name" className="block text-xs font-semibold text-[#0f172a] dark:text-[#f1f5f9] mb-1.5">
                        Full Name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        value={contactForm.name}
                        onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                        placeholder="Priya Nair"
                        className="w-full rounded-xl border border-[#cbd5e1] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] dark:text-[#f1f5f9] dark:placeholder-[#94a3b8] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5] dark:focus:ring-[#a5b4fc]"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className="block text-xs font-semibold text-[#0f172a] dark:text-[#f1f5f9] mb-1.5">
                        Email Address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        value={contactForm.email}
                        onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                        placeholder="priya@example.in"
                        className="w-full rounded-xl border border-[#cbd5e1] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] dark:text-[#f1f5f9] dark:placeholder-[#94a3b8] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5] dark:focus:ring-[#a5b4fc]"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="contact-subject" className="block text-xs font-semibold text-[#0f172a] dark:text-[#f1f5f9] mb-1.5">
                      Subject
                    </label>
                    <input
                      id="contact-subject"
                      type="text"
                      value={contactForm.subject}
                      onChange={(e) => setContactForm((f) => ({ ...f, subject: e.target.value }))}
                      placeholder="Complaint follow-up or ward onboarding"
                      className="w-full rounded-xl border border-[#cbd5e1] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] dark:text-[#f1f5f9] dark:placeholder-[#94a3b8] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5] dark:focus:ring-[#a5b4fc]"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-semibold text-[#0f172a] dark:text-[#f1f5f9] mb-1.5">
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      value={contactForm.message}
                      onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                      placeholder="Share how our team can help..."
                      className="w-full rounded-xl border border-[#cbd5e1] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] dark:text-[#f1f5f9] dark:placeholder-[#94a3b8] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5] dark:focus:ring-[#a5b4fc]"
                    />
                  </div>
                  {contactError && (
                    <p className="text-xs font-medium text-[#DC5353] dark:text-[#FFB2B2]" role="alert">
                      {contactError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={contactSubmitting}
                    className="civic-btn-primary px-6 py-2.5 text-sm font-semibold disabled:opacity-60 rounded-xl"
                  >
                    {contactSubmitting ? 'Sending...' : 'Send Message'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#0f172a] dark:bg-[#1b2030] text-[#e2e8f0] dark:text-[#e0e7ff] border-t border-[#1e293b] dark:border-[#2a3147]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-8">
            <div className="max-w-xs">
              <CivicWordmark light />
              <p className="mt-3 text-sm text-[#cbd5e1] leading-relaxed">
                Connecting Citizens. Building Better Cities. Open, transparent civic issue reporting
                and municipal resolution.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
              <div>
                <p className="font-semibold text-white mb-3">Platform</p>
                <ul className="space-y-2 text-[#cbd5e1]">
                  <li>
                    <button type="button" onClick={() => navigate('/report')} className="hover:text-white">
                      Report an Issue
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => navigate('/map')} className="hover:text-white">
                      Interactive Map
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => navigate('/login')} className="hover:text-white">
                      Citizen Sign In
                    </button>
                  </li>
                </ul>
              </div>
              <div>
                <p className="font-semibold text-white mb-3">Municipal</p>
                <ul className="space-y-2 text-[#cbd5e1]">
                  <li>
                    <button type="button" onClick={() => navigate('/admin')} className="hover:text-white">
                      Admin Dashboard
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => navigate('/register')} className="hover:text-white">
                      Register Account
                    </button>
                  </li>
                </ul>
              </div>
              <div>
                <p className="font-semibold text-white mb-3">Display</p>
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="inline-flex items-center gap-2 text-[#cbd5e1] hover:text-white"
                >
                  {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  {darkMode ? 'Light mode' : 'Dark mode'}
                </button>
              </div>
            </div>
          </div>
          <div className="mt-10 pt-6 border-t border-[#243248] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#94a3b8]">
            <span>&copy; 2026 CivicSetu Municipal Portal. All rights reserved.</span>
            <span>Smart civic infrastructure reporting & resolution.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
