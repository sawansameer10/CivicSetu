import { useEffect, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { CivicMap, type MapComplaintPoint } from '../components/CivicMap';
import { CivicWordmark } from '../components/CivicBrand';
import { PortalLayout } from '../components/PortalLayout';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';
import { getMarkerColor, getStatusTextClass } from '../utils/civicLogic';
import {
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  ISSUE_CATEGORIES,
} from '../types/civic';

export function InteractiveMapPage() {
  const { user, navigate } = useApp();
  const [points, setPoints] = useState<MapComplaintPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [priority, setPriority] = useState('All');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (category !== 'All') params.set('category', category);
    if (status !== 'All') params.set('status', status);
    if (priority !== 'All') params.set('priority', priority);
    if (search.trim()) params.set('search', search.trim());

    apiRequest<{ complaints: MapComplaintPoint[] }>(`/public/map?${params.toString()}`)
      .then((res) => setPoints(res.complaints))
      .catch(() => setPoints([]))
      .finally(() => setLoading(false));
  }, [category, status, priority, search]);

  const handleSelectComplaint = (id: string) => {
    if (user) {
      navigate(`/complaints/${id}`);
    } else {
      navigate('/login');
    }
  };

  const content = (
    <div className="space-y-4">
      {/* Filters Toolbar */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-[#64748b] dark:text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search area, street, or complaint ID..."
            aria-label="Search map issues"
            className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
          className="rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
        >
          <option value="All">All Categories</option>
          {ISSUE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter by status"
          className="rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
        >
          <option value="All">All Statuses</option>
          {COMPLAINT_STATUSES.filter((s) => s !== 'Rejected').map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          aria-label="Filter by priority"
          className="rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
        >
          <option value="All">All Priorities</option>
          {COMPLAINT_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#475569] dark:text-[#94a3b8] px-1">
        <div className="flex flex-wrap items-center gap-4">
          {[
            { label: 'Urgent', color: '#DC5353' },
            { label: 'Pending', color: '#F2A93B' },
            { label: 'In Progress / Assigned', color: '#2563EB' },
            { label: 'Resolved', color: '#21976B' },
          ].map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5 font-medium">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              {item.label}
            </span>
          ))}
        </div>
        <span className="font-mono tabular-nums">
          {loading ? 'Loading...' : `${points.length} issue(s) plotted`}
        </span>
      </div>

      {/* Map + List Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8">
          <CivicMap
            points={points}
            heightClass="h-[520px] sm:h-[580px]"
            onSelectComplaint={handleSelectComplaint}
          />
        </div>
        <div className="lg:col-span-4 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] flex flex-col max-h-[580px]">
          <div className="px-4 py-3 border-b border-[#e5e9f2] dark:border-[#23293a] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0f172a] dark:text-[#f1f5f9]">
              Mapped issues
            </h2>
            <span className="text-xs text-[#64748b] dark:text-[#94a3b8] tabular-nums">{points.length}</span>
          </div>
          <div className="overflow-y-auto divide-y divide-[#eceff5] dark:divide-[#1e2433] flex-1">
            {points.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
                No complaints match the current map filters.
              </div>
            ) : (
              points.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => handleSelectComplaint(pt.id)}
                  className="w-full text-left px-4 py-3 hover:bg-[#f8f9fc] dark:hover:bg-[#1b2030] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#64748b] dark:text-[#94a3b8] tabular-nums">
                      {pt.complaintId}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${getStatusTextClass(pt.status)}`}
                    >
                      {pt.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] line-clamp-1">
                    {pt.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748b] dark:text-[#94a3b8] flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: getMarkerColor(pt) }}
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {pt.area || pt.location} · {pt.category}
                    </span>
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (user) {
    return (
      <PortalLayout title="Interactive Issue Map" breadcrumb="CivicSetu / Live City Map">
        {content}
      </PortalLayout>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0b0e14] text-[#0f172a] dark:text-[#f1f5f9]">
      <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#0f131d]/95 backdrop-blur-sm border-b border-[#e5e9f2] dark:border-[#1e2433] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <button type="button" onClick={() => navigate('/')} className="whitespace-nowrap shrink-0">
          <CivicWordmark compact />
        </button>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#475569] hover:text-[#0f172a] dark:hover:text-white whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Home
          </button>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg whitespace-nowrap shrink-0"
          >
            Sign In to Report
          </button>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-5">
          <h1 className="font-display text-2xl font-extrabold text-[#0f172a] dark:text-[#f1f5f9]">
            Live civic issue map
          </h1>
          <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-1">
            Explore public infrastructure reports across municipal wards. Sign in to view full timelines or submit a report.
          </p>
        </div>
        {content}
      </main>
    </div>
  );
}
