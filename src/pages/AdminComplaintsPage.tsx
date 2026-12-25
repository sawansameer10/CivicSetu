import { useCallback, useEffect, useState } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';
import {
  formatRelativeDate,
  getPriorityTextClass,
  getStatusTextClass,
} from '../utils/civicLogic';
import {
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  ISSUE_CATEGORIES,
  type ComplaintRecord,
} from '../types/civic';

export function AdminComplaintsPage() {
  const { navigate } = useApp();
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [priority, setPriority] = useState('All');
  const [sortBy, setSortBy] = useState<'createdAt' | 'priority' | 'status'>('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: '10',
      sortBy,
      sortDir,
    });
    if (search.trim()) params.set('search', search.trim());
    if (category !== 'All') params.set('category', category);
    if (status !== 'All') params.set('status', status);
    if (priority !== 'All') params.set('priority', priority);

    try {
      const res = await apiRequest<{
        complaints: ComplaintRecord[];
        pagination: { total: number; totalPages: number };
      }>(`/complaints?${params.toString()}`);
      setComplaints(res.complaints);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
    } catch {
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, sortDir, search, category, status, priority]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleSort = (col: 'createdAt' | 'priority' | 'status') => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  return (
    <PortalLayout
      title="Complaint Management"
      breadcrumb={`Administration / All Complaints (${total})`}
    >
      <div className="space-y-4">
        {/* Filter bar */}
        <div className="p-4 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#64748b] dark:text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search ID, title, citizen, or area..."
              aria-label="Search complaints"
              className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <select
            value={category}
            onChange={(e) => {
              setPage(1);
              setCategory(e.target.value);
            }}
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
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            aria-label="Filter by status"
            className="rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
          >
            <option value="All">All Statuses</option>
            {COMPLAINT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={priority}
            onChange={(e) => {
              setPage(1);
              setPriority(e.target.value);
            }}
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

        {/* Paginated Table */}
        <div className="rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-12 rounded-lg bg-[#f1f5f9] dark:bg-[#1b2030] animate-pulse" />
              ))}
            </div>
          ) : complaints.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
              No complaints match your filter selection.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#e5e9f2] dark:border-[#23293a] text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">
                    <th className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('createdAt')}
                        className="inline-flex items-center gap-1 hover:text-[#0f172a] dark:hover:text-white"
                      >
                        ID / Date
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Issue & Area</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('priority')}
                        className="inline-flex items-center gap-1 hover:text-[#0f172a] dark:hover:text-white"
                      >
                        Priority
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-[#0f172a] dark:hover:text-white"
                      >
                        Status
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceff5] dark:divide-[#1e2433]">
                  {complaints.map((cmp) => (
                    <tr key={cmp.id} className="hover:bg-[#f8f9fc] dark:hover:bg-[#1b2030]">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="font-mono text-xs text-[#0f172a] dark:text-[#f1f5f9] tabular-nums">
                          {cmp.complaintId}
                        </p>
                        <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">{formatRelativeDate(cmp.createdAt)}</p>
                      </td>
                      <td className="px-4 py-3.5 min-w-[230px]">
                        <p className="font-semibold text-[#0f172a] dark:text-[#f1f5f9] max-w-xs truncate">
                          {cmp.title}
                        </p>
                        <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                          {cmp.area} · {cmp.category}
                          {cmp.aiClassification?.spamLikelihood === 'high' && (
                            <span className="ml-1.5 font-semibold text-[#DC5353]">· Flagged</span>
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#475569] dark:text-[#94a3b8] whitespace-nowrap">
                        <p>{cmp.departmentName || 'Unassigned'}</p>
                        {cmp.assignedStaffName && (
                          <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">{cmp.assignedStaffName}</p>
                        )}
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
                          Review & Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          <div className="px-5 py-3 border-t border-[#e5e9f2] dark:border-[#23293a] flex items-center justify-between text-xs text-[#64748b] dark:text-[#94a3b8]">
            <span className="tabular-nums">
              Page {page} of {totalPages} · {total} complaint(s)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] disabled:opacity-40"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
}
