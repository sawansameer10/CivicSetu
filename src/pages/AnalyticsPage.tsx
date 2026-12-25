import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PortalLayout } from '../components/PortalLayout';
import { apiRequest } from '../utils/api';
import type { AreaPerformanceItem } from '../types/civic';

interface OverviewStats {
  totalComplaints: number;
  resolvedComplaints: number;
  avgResolutionHours: number;
  avgRating: number;
  feedbackCount: number;
}

interface DeptStat {
  departmentId: string;
  shortName: string;
  total: number;
  resolved: number;
  resolutionRate: number;
  avgResolutionHours: number;
}

export function AnalyticsPage() {
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [areas, setAreas] = useState<AreaPerformanceItem[]>([]);
  const [departments, setDepartments] = useState<DeptStat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiRequest<{ overview: OverviewStats }>('/analytics/overview'),
      apiRequest<{ areas: AreaPerformanceItem[] }>('/analytics/areas'),
      apiRequest<{ departments: DeptStat[] }>('/analytics/departments'),
    ])
      .then(([ov, ar, dp]) => {
        setOverview(ov.overview);
        setAreas(ar.areas);
        setDepartments(dp.departments);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const resolutionRate =
    overview && overview.totalComplaints > 0
      ? Math.round((overview.resolvedComplaints / overview.totalComplaints) * 100)
      : 0;

  return (
    <PortalLayout
      title="Analytics & Area Indexing"
      breadcrumb="Administration / Insights"
    >
      {/* Top KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Issues Reported', value: overview?.totalComplaints ?? 0, unit: '' },
          { label: 'Total Issues Resolved', value: overview?.resolvedComplaints ?? 0, unit: `(${resolutionRate}%)` },
          { label: 'Avg Resolution Time', value: overview?.avgResolutionHours ?? 0, unit: 'hrs' },
          { label: 'Citizen Satisfaction', value: overview?.avgRating ?? 0, unit: `/ 5 (${overview?.feedbackCount ?? 0} reviews)` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-5 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]"
          >
            <p className="text-xs font-medium text-[#64748b] dark:text-[#94a3b8]">{kpi.label}</p>
            {loading ? (
              <div className="mt-2 h-8 w-20 rounded bg-[#e2e8f0] dark:bg-[#1f2538] animate-pulse" />
            ) : (
              <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums">
                {kpi.value}
                {kpi.unit && (
                  <span className="ml-1.5 text-xs font-sans font-normal text-[#64748b] dark:text-[#94a3b8]">
                    {kpi.unit}
                  </span>
                )}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]">
          <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9] mb-4">
            Area Performance Index by ward (0–100)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={areas} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="area" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="performanceIndex" name="Index Score" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]">
          <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9] mb-4">
            Average resolution time by department (hrs)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departments.filter((d) => d.avgResolutionHours > 0)} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="avgResolutionHours" name="Avg Hours" fill="#0f172a" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Formula Explanation */}
      <div className="mt-6 p-5 rounded-xl bg-[#eef2ff] dark:bg-[#0e1118] border border-[#c7d2fe] dark:border-[#23293a] text-xs sm:text-sm text-[#0f172a] dark:text-[#e2e8f0]">
        <p className="font-bold text-[#0f172a] dark:text-[#f1f5f9]">
          How the Area Performance Index is calculated
        </p>
        <p className="mt-1 leading-relaxed text-[#475569] dark:text-[#94a3b8]">
          Each ward receives a weighted score out of 100 computed directly from live complaint records:
          <span className="font-semibold text-[#0f172a] dark:text-white"> 50% Resolution Rate</span> (percentage of complaints resolved),
          <span className="font-semibold text-[#0f172a] dark:text-white"> 25% Resolution Speed</span> (100 points at 12 hrs or less, tapering to 0 at 168 hrs / 7 days), and
          <span className="font-semibold text-[#0f172a] dark:text-white"> 25% Citizen Feedback Score</span> (average 1–5 star rating normalized to 0–100; neutral 70 if no ratings recorded yet).
        </p>
      </div>

      {/* Area Breakdown Table */}
      <div className="mt-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#e5e9f2] dark:border-[#23293a]">
          <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
            Area-wise performance table
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[#e5e9f2] dark:border-[#23293a] text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">
                <th className="px-6 py-3">Ward / Area</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Resolved</th>
                <th className="px-4 py-3 text-right">Resolution %</th>
                <th className="px-4 py-3 text-right">Avg Time</th>
                <th className="px-4 py-3 text-right">Avg Rating</th>
                <th className="px-6 py-3 text-right">Index / Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eceff5] dark:divide-[#1e2433]">
              {areas.map((a) => (
                <tr key={a.area} className="hover:bg-[#f8f9fc] dark:hover:bg-[#1b2030]">
                  <td className="px-6 py-3.5 font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
                    {a.area}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">{a.totalComplaints}</td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">{a.resolvedComplaints}</td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">{a.resolutionRate}%</td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                    {a.avgResolutionHours > 0 ? `${a.avgResolutionHours}h` : '—'}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                    {a.ratingCount > 0 ? `${a.avgRating}/5` : '—'}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono text-xs font-bold tabular-nums text-[#4f46e5] dark:text-[#a5b4fc]">
                    {a.performanceIndex} ({a.grade})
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
