import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';
import { ISSUE_CATEGORIES, type DepartmentRecord, type IssueCategory } from '../types/civic';

export function DepartmentsPage() {
  const { user, pushToast, confirm } = useApp();
  const isAdmin = user?.role === 'admin';
  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    email: '',
    phone: '',
    categories: [] as IssueCategory[],
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ departments: DepartmentRecord[] }>('/departments');
      setDepartments(res.departments);
    } catch {
      setDepartments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 3) {
      pushToast('error', 'Department name must be at least 3 characters.');
      return;
    }
    try {
      await apiRequest('/departments', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      pushToast('success', 'Department added.');
      setModalOpen(false);
      setForm({ name: '', description: '', email: '', phone: '', categories: [] });
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to create department.');
    }
  };

  const handleDelete = async (dept: DepartmentRecord) => {
    const ok = await confirm({
      title: `Remove ${dept.name}?`,
      description: 'Existing complaints will retain their historical department label.',
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiRequest(`/departments/${dept.id}`, { method: 'DELETE' });
      pushToast('success', 'Department removed.');
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to delete department.');
    }
  };

  return (
    <PortalLayout
      title="Departments"
      breadcrumb="Administration / Municipal Units"
      actions={
        isAdmin ? (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Department
          </button>
        ) : undefined
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-xl bg-white dark:bg-[#131722] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {departments.map((dept) => (
            <div
              key={dept.id}
              className="p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] text-[#64748b] dark:text-[#94a3b8] tabular-nums">
                      {dept.departmentId}
                    </p>
                    <h2 className="mt-0.5 text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                      {dept.name}
                    </h2>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(dept)}
                      aria-label={`Delete ${dept.name}`}
                      className="p-1.5 text-[#64748b] dark:text-[#94a3b8] hover:text-[#DC5353] rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="mt-2 text-xs text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                  {dept.description}
                </p>
                {dept.email && (
                  <p className="mt-2 text-[11px] text-[#64748b] dark:text-[#94a3b8]">{dept.email}</p>
                )}
              </div>

              <dl className="mt-5 pt-4 border-t border-[#e5e9f2] dark:border-[#1e2433] grid grid-cols-3 gap-2 text-center">
                <div>
                  <dt className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Total</dt>
                  <dd className="font-mono text-base font-bold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums">
                    {dept.totalComplaints ?? 0}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Resolved</dt>
                  <dd className="font-mono text-base font-bold text-[#21976B] tabular-nums">
                    {dept.resolvedComplaints ?? 0}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Staff</dt>
                  <dd className="font-mono text-base font-bold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums">
                    {dept.staffCount ?? 0}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-center text-[11px] text-[#64748b] dark:text-[#94a3b8] tabular-nums">
                Avg resolution: {dept.avgResolutionHours ? `${dept.avgResolutionHours} hrs` : 'No completed cases yet'}
              </p>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                Add Municipal Department
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="text-[#64748b] dark:text-[#94a3b8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label htmlFor="dept-name" className="block text-xs font-semibold mb-1">Department Name</label>
              <input
                id="dept-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="dept-desc" className="block text-xs font-semibold mb-1">Description</label>
              <textarea
                id="dept-desc"
                rows={2}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="dept-email" className="block text-xs font-semibold mb-1">Email</label>
                <input
                  id="dept-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="dept-phone" className="block text-xs font-semibold mb-1">Phone</label>
                <input
                  id="dept-phone"
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <span className="block text-xs font-semibold mb-2">Handled categories</span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {ISSUE_CATEGORIES.map((cat) => (
                  <label key={cat} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.categories.includes(cat)}
                      onChange={(e) => {
                        setForm((f) => ({
                          ...f,
                          categories: e.target.checked
                            ? [...f.categories, cat]
                            : f.categories.filter((c) => c !== cat),
                        }));
                      }}
                    />
                    <span className="truncate">{cat}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#e5e9f2] dark:border-[#23293a]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-[#e5e9f2] dark:border-[#2d354a]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg"
              >
                Create Department
              </button>
            </div>
          </form>
        </div>
      )}
    </PortalLayout>
  );
}
