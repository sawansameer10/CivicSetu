import { useEffect, useState } from 'react';
import { PlusCircle, Search, ClipboardList } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';
import {
  formatRelativeDate,
  getPriorityTextClass,
  getStatusTextClass,
} from '../utils/civicLogic';
import type { ComplaintRecord, ComplaintStatus } from '../types/civic';

const FILTER_TABS: Array<'All' | ComplaintStatus> = [
  'All',
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
];

export function MyComplaintsPage() {
  const { navigate } = useApp();
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'All' | ComplaintStatus>('All');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter !== 'All') params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());
    apiRequest<{ complaints: ComplaintRecord[] }>(`/complaints?${params.toString()}`)
      .then((res) => setComplaints(res.complaints))
      .catch(() => setComplaints([]))
      .finally(() => setLoading(false));
  }, [statusFilter, search]);

  return (
    <PortalLayout
      title="My Complaints"
      breadcrumb="Citizen Portal / Complaint History"
      actions={
        <button
          type="button"
          onClick={() => navigate('/report')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          New Report
        </button>
      }
    >
      <div className="space-y-4">
        {/* Search & Filter Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  statusFilter === tab
                    ? 'bg-[#4f46e5] text-white dark:bg-[#6366f1] dark:text-[#ffffff]'
                    : 'bg-white dark:bg-[#131722] text-[#475569] dark:text-[#94a3b8] border border-[#e5e9f2] dark:border-[#23293a] hover:bg-[#eef2ff] dark:hover:bg-[#1b2030]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-[#64748b] dark:text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID or title..."
              aria-label="Search complaints by ID or title"
              className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#131722] pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 rounded-lg bg-[#f1f5f9] dark:bg-[#1b2030] animate-pulse" />
              ))}
            </div>
          ) : complaints.length === 0 ? (
            <div className="p-12 text-center">
              <ClipboardList className="w-10 h-10 mx-auto text-[#94a3b8]" />
              <h3 className="mt-3 text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                No matching complaints found
              </h3>
              <p className="mt-1 text-sm text-[#64748b] dark:text-[#94a3b8]">
                Adjust your filters or submit a new civic issue report.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#e5e9f2] dark:border-[#23293a] text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">
                    <th className="px-5 py-3">Complaint ID</th>
                    <th className="px-4 py-3">Issue</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceff5] dark:divide-[#1e2433]">
                  {complaints.map((cmp) => (
                    <tr
                      key={cmp.id}
                      className="hover:bg-[#f8f9fc] dark:hover:bg-[#1b2030] transition-colors"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap tabular-nums">
                        {cmp.complaintId}
                      </td>
                      <td className="px-4 py-3.5 min-w-[220px]">
                        <p className="font-semibold text-[#0f172a] dark:text-[#f1f5f9] max-w-xs truncate">
                          {cmp.title}
                        </p>
                        <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                          {cmp.location} · {formatRelativeDate(cmp.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#475569] dark:text-[#94a3b8] whitespace-nowrap">
                        {cmp.category}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
                        {cmp.departmentName || 'Unassigned'}
                      </td>
                      <td className={`px-4 py-3.5 text-xs whitespace-nowrap ${getPriorityTextClass(cmp.priority)}`}>
                        {cmp.priority}
                      </td>
                      <td className={`px-4 py-3.5 text-xs font-semibold whitespace-nowrap ${getStatusTextClass(cmp.status)}`}>
                        {cmp.status}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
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
      </div>
    </PortalLayout>
  );
}
