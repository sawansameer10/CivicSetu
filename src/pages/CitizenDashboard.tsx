import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, PlusCircle, ClipboardList } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';
import {
  formatRelativeDate,
  getPriorityTextClass,
  getStatusTextClass,
} from '../utils/civicLogic';
import type { ComplaintRecord } from '../types/civic';

export function CitizenDashboard() {
  const { user, navigate, notifications, markNotificationRead } = useApp();
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    apiRequest<{ complaints: ComplaintRecord[] }>('/complaints?limit=50')
      .then((res) => setComplaints(res.complaints))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const total = complaints.length;
  const pending = complaints.filter((c) =>
    ['Submitted', 'Under Review', 'Verified'].includes(c.status)
  ).length;
  const inProgress = complaints.filter((c) =>
    ['Assigned', 'In Progress'].includes(c.status)
  ).length;
  const resolved = complaints.filter((c) => c.status === 'Resolved').length;

  const chartData = [
    { name: 'Pending', count: pending },
    { name: 'Assigned', count: complaints.filter((c) => c.status === 'Assigned').length },
    { name: 'In Progress', count: complaints.filter((c) => c.status === 'In Progress').length },
    { name: 'Resolved', count: resolved },
    { name: 'Rejected', count: complaints.filter((c) => c.status === 'Rejected').length },
  ];

  return (
    <PortalLayout
      title={`Welcome, ${user?.fullName.split(' ')[0] || 'Citizen'}`}
      breadcrumb="Citizen Portal / Overview"
      actions={
        <button
          type="button"
          onClick={() => navigate('/report')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          Report New Issue
        </button>
      }
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-[#FDF2F2] dark:bg-[#2a1720] border border-[#F5C2C2] dark:border-[#5c2838] text-sm text-[#DC5353] dark:text-[#FFB8B8]">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Submitted', value: total, note: 'All time reports' },
          { label: 'Pending Review', value: pending, note: 'Submitted or verified' },
          { label: 'In Progress', value: inProgress, note: 'Assigned to field crews' },
          { label: 'Resolved', value: resolved, note: 'Completed repairs' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-5 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]"
          >
            <p className="text-xs font-medium text-[#64748b] dark:text-[#94a3b8]">{kpi.label}</p>
            {loading ? (
              <div className="mt-2 h-8 w-16 rounded bg-[#e2e8f0] dark:bg-[#1f2538] animate-pulse" />
            ) : (
              <p className="mt-1.5 font-mono text-3xl font-semibold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums">
                {kpi.value}
              </p>
            )}
            <p className="mt-1 text-xs text-[#64748b] dark:text-[#94a3b8]">{kpi.note}</p>
          </div>
        ))}
      </div>

      {/* Main Split: Chart + Notifications */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
              Complaint status overview
            </h2>
            <span className="text-xs text-[#64748b] dark:text-[#94a3b8] tabular-nums">{total} total</span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #e2e8f0',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
              Recent updates
            </h2>
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="text-xs font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
            >
              View all
            </button>
          </div>

          {notifications.length === 0 ? (
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] my-auto py-8 text-center">
              You have no updates yet. Submit an issue to receive real-time status notifications.
            </p>
          ) : (
            <div className="divide-y divide-[#eceff5] dark:divide-[#1e2433] flex-1">
              {notifications.slice(0, 4).map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => {
                    void markNotificationRead(note.id);
                    if (note.complaintId) navigate(`/complaints/${note.complaintId}`);
                  }}
                  className="w-full text-left py-3 hover:opacity-80 transition-opacity"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0f172a] dark:text-[#f1f5f9] truncate">
                      {note.title}
                    </span>
                    <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] shrink-0 tabular-nums">
                      {formatRelativeDate(note.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#64748b] dark:text-[#94a3b8] line-clamp-2">
                    {note.message}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Complaints */}
      <div className="mt-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] overflow-hidden">
        <div className="px-6 py-4 flex items-center justify-between border-b border-[#e5e9f2] dark:border-[#23293a]">
          <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
            Recent complaints
          </h2>
          <button
            type="button"
            onClick={() => navigate('/complaints')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
          >
            View all complaints
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-[#f1f5f9] dark:bg-[#1b2030] animate-pulse" />
            ))}
          </div>
        ) : complaints.length === 0 ? (
          <div className="p-10 text-center">
            <ClipboardList className="w-10 h-10 mx-auto text-[#94a3b8]" />
            <h3 className="mt-3 text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
              No complaints submitted yet
            </h3>
            <p className="mt-1 text-sm text-[#64748b] dark:text-[#94a3b8]">
              Spot a pothole, broken streetlight, or leaking pipe? Report it in minutes.
            </p>
            <button
              type="button"
              onClick={() => navigate('/report')}
              className="mt-4 px-5 py-2.5 text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg"
            >
              Report First Issue
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#e5e9f2] dark:border-[#23293a] text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  <th className="px-6 py-3">ID</th>
                  <th className="px-4 py-3">Title & Area</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceff5] dark:divide-[#1e2433]">
                {complaints.slice(0, 5).map((cmp) => (
                  <tr
                    key={cmp.id}
                    className="hover:bg-[#f8f9fc] dark:hover:bg-[#1b2030] transition-colors"
                  >
                    <td className="px-6 py-3.5 font-mono text-xs text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap tabular-nums">
                      {cmp.complaintId}
                    </td>
                    <td className="px-4 py-3.5 min-w-[220px]">
                      <p className="font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate max-w-xs">
                        {cmp.title}
                      </p>
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">{cmp.area} · {formatRelativeDate(cmp.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#475569] dark:text-[#94a3b8] whitespace-nowrap">
                      {cmp.category}
                    </td>
                    <td className={`px-4 py-3.5 text-xs whitespace-nowrap ${getPriorityTextClass(cmp.priority)}`}>
                      {cmp.priority}
                    </td>
                    <td className={`px-4 py-3.5 text-xs font-semibold whitespace-nowrap ${getStatusTextClass(cmp.status)}`}>
                      {cmp.status}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigate(`/complaints/${cmp.id}`)}
                        className="text-xs font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
