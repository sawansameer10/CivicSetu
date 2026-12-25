import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';
import { formatRelativeDate, getPriorityTextClass, getStatusTextClass } from '../utils/civicLogic';
import type { ComplaintRecord } from '../types/civic';

interface OverviewResponse {
  overview: {
    totalComplaints: number;
    newComplaints: number;
    pendingComplaints: number;
    inProgressComplaints: number;
    resolvedComplaints: number;
    rejectedComplaints: number;
    urgentOpen: number;
    avgResolutionHours: number;
    avgRating: number;
    statusBreakdown: Array<{ status: string; count: number }>;
  };
}

interface CategoryDatum {
  category: string;
  shortName: string;
  total: number;
  resolved: number;
  open: number;
}

interface DeptDatum {
  departmentId: string;
  shortName: string;
  total: number;
  resolved: number;
  avgResolutionHours: number;
}

interface TrendDatum {
  month: string;
  reported: number;
  resolved: number;
}

const PIE_COLORS = ['#F2A93B', '#D97706', '#4f46e5', '#2563EB', '#1D4ED8', '#21976B', '#DC5353'];

export function AdminDashboard() {
  const { navigate } = useApp();
  const [overview, setOverview] = useState<OverviewResponse['overview'] | null>(null);
  const [categories, setCategories] = useState<CategoryDatum[]>([]);
  const [departments, setDepartments] = useState<DeptDatum[]>([]);
  const [trends, setTrends] = useState<TrendDatum[]>([]);
  const [recent, setRecent] = useState<ComplaintRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiRequest<OverviewResponse>('/analytics/overview'),
      apiRequest<{ categories: CategoryDatum[] }>('/analytics/categories'),
      apiRequest<{ departments: DeptDatum[] }>('/analytics/departments'),
      apiRequest<{ trends: TrendDatum[] }>('/analytics/trends'),
      apiRequest<{ complaints: ComplaintRecord[] }>('/complaints?limit=10'),
    ])
      .then(([ov, cat, dept, tr, cmp]) => {
        setOverview(ov.overview);
        setCategories(cat.categories);
        setDepartments(dept.departments);
        setTrends(tr.trends);
        setRecent(cmp.complaints);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const urgentAlerts = recent.filter(
    (c) => c.priority === 'Urgent' && c.status !== 'Resolved' && c.status !== 'Rejected'
  );

  return (
    <PortalLayout
      title="Municipal Overview"
      breadcrumb="Administration / Dashboard"
      actions={
        <button
          type="button"
          onClick={() => navigate('/admin/complaints')}
          className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Manage Complaints
        </button>
      }
    >
      {/* 6 KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { label: 'Total Complaints', value: overview?.totalComplaints ?? 0 },
          { label: 'New Complaints', value: overview?.newComplaints ?? 0 },
          { label: 'Pending Review', value: overview?.pendingComplaints ?? 0 },
          { label: 'In Progress', value: overview?.inProgressComplaints ?? 0 },
          { label: 'Resolved', value: overview?.resolvedComplaints ?? 0 },
          { label: 'Rejected', value: overview?.rejectedComplaints ?? 0 },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-4 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]"
          >
            <p className="text-xs font-medium text-[#64748b] dark:text-[#94a3b8] truncate">
              {kpi.label}
            </p>
            {loading ? (
              <div className="mt-2 h-8 w-12 rounded bg-[#e2e8f0] dark:bg-[#1b2030] animate-pulse" />
            ) : (
              <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums">
                {kpi.value}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Urgent Alerts Banner */}
      {urgentAlerts.length > 0 && (
        <div className="mt-6 p-4 rounded-xl bg-[#FDF2F2] dark:bg-[#2a1720] border border-[#F5C2C2] dark:border-[#5c2838] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#DC5353] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#9B2C2C] dark:text-[#FFB2B2]">
                {urgentAlerts.length} urgent open issue(s) require attention
              </p>
              <p className="text-xs text-[#B91C1C] dark:text-[#FFA3A3]">
                {urgentAlerts.map((u) => u.complaintId).join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/complaints/${urgentAlerts[0].id}`)}
            className="text-xs font-semibold text-[#9B2C2C] dark:text-[#FFB2B2] hover:underline whitespace-nowrap shrink-0"
          >
            Inspect first urgent report &rarr;
          </button>
        </div>
      )}

      {/* Charts Row 1 */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]">
          <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9] mb-4">
            Monthly complaint trends
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Area type="monotone" dataKey="reported" name="Reported" stroke="#0f172a" fill="#e0e7ff" strokeWidth={2} />
                <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#21976B" fill="#21976B22" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] flex flex-col">
          <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9] mb-2">
            Complaints by status
          </h2>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={(overview?.statusBreakdown || []).filter((s) => s.count > 0)}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={46}
                  outerRadius={76}
                  paddingAngle={2}
                >
                  {(overview?.statusBreakdown || [])
                    .filter((s) => s.count > 0)
                    .map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            {(overview?.statusBreakdown || [])
              .filter((s) => s.count > 0)
              .map((item, idx) => (
                <div key={item.status} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[#475569] dark:text-[#94a3b8] truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.status}</span>
                  </span>
                  <span className="font-mono font-semibold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums">
                    {item.count}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]">
          <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9] mb-4">
            Complaints by category
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis type="category" dataKey="shortName" width={142} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="total" name="Total" fill="#4f46e5" radius={[0, 5, 5, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]">
          <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9] mb-4">
            Department performance & resolution time
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departments.filter((d) => d.total > 0)} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="total" name="Assigned" fill="#0f172a" radius={[5, 5, 0, 0]} maxBarSize={28} />
                <Bar dataKey="resolved" name="Resolved" fill="#21976B" radius={[5, 5, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="mt-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#e5e9f2] dark:border-[#23293a] flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
            Recent complaint activity
          </h2>
          <button
            type="button"
            onClick={() => navigate('/admin/complaints')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
          >
            Open queue
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[#e5e9f2] dark:border-[#23293a] text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">
                <th className="px-6 py-3">ID</th>
                <th className="px-4 py-3">Complaint</th>
                <th className="px-4 py-3">Citizen</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eceff5] dark:divide-[#1e2433]">
              {recent.slice(0, 6).map((cmp) => (
                <tr key={cmp.id} className="hover:bg-[#f8f9fc] dark:hover:bg-[#1b2030]">
                  <td className="px-6 py-3 font-mono text-xs text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap tabular-nums">
                    {cmp.complaintId}
                  </td>
                  <td className="px-4 py-3 min-w-[200px]">
                    <p className="font-semibold text-[#0f172a] dark:text-[#f1f5f9] max-w-xs truncate">
                      {cmp.title}
                    </p>
                    <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">{cmp.area} · {formatRelativeDate(cmp.createdAt)}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#475569] dark:text-[#94a3b8] whitespace-nowrap">
                    {cmp.citizenName}
                  </td>
                  <td className={`px-4 py-3 text-xs whitespace-nowrap ${getPriorityTextClass(cmp.priority)}`}>
                    {cmp.priority}
                  </td>
                  <td className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${getStatusTextClass(cmp.status)}`}>
                    {cmp.status}
                  </td>
                  <td className="px-6 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => navigate(`/complaints/${cmp.id}`)}
                      className="text-xs font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PortalLayout>
  );
}
