import { useCallback, useEffect, useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';
import type { DepartmentRecord, UserProfile } from '../types/civic';

export function StaffManagementPage() {
  const { pushToast } = useApp();
  const [staff, setStaff] = useState<UserProfile[]>([]);
  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    departmentId: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, dRes] = await Promise.all([
        apiRequest<{ staff: UserProfile[] }>('/users/staff'),
        apiRequest<{ departments: DepartmentRecord[] }>('/departments'),
      ]);
      setStaff(sRes.staff);
      setDepartments(dRes.departments);
    } catch {
      setStaff([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/users/staff', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          departmentId: form.departmentId || null,
        }),
      });
      pushToast('success', 'Staff account created and approved.');
      setModalOpen(false);
      setForm({ fullName: '', email: '', mobile: '', password: '', departmentId: '' });
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to create staff account.');
    }
  };

  const handleDepartmentChange = async (userId: string, departmentId: string) => {
    try {
      await apiRequest(`/users/staff/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ departmentId: departmentId || null }),
      });
      pushToast('success', 'Department assignment updated.');
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleToggleActive = async (member: UserProfile) => {
    try {
      await apiRequest(`/users/staff/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !member.isActive }),
      });
      pushToast('success', `${member.fullName} is now ${!member.isActive ? 'active' : 'inactive'}.`);
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  return (
    <PortalLayout
      title="Staff Management"
      breadcrumb="Administration / Department Officers"
      actions={
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          Add Staff Member
        </button>
      }
    >
      <div className="rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-[#f1f5f9] dark:bg-[#1b2030] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#e5e9f2] dark:border-[#23293a] text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  <th className="px-6 py-3">Officer</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Assigned Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceff5] dark:divide-[#1e2433]">
                {staff.map((member) => (
                  <tr key={member.id} className="hover:bg-[#f8f9fc] dark:hover:bg-[#1b2030]">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
                        {member.fullName}
                      </p>
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                        {member.email} · {member.mobile}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs capitalize text-[#475569] dark:text-[#94a3b8]">
                      {member.role}
                    </td>
                    <td className="px-4 py-3.5">
                      {member.role === 'staff' ? (
                        <select
                          value={member.departmentId || ''}
                          onChange={(e) => void handleDepartmentChange(member.id, e.target.value)}
                          aria-label={`Department for ${member.fullName}`}
                          className="rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-2.5 py-1.5 text-xs"
                        >
                          <option value="">Unassigned</option>
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">All departments</span>
                      )}
                    </td>
                    <td className={`px-4 py-3.5 text-xs font-semibold ${member.isActive ? 'text-[#21976B]' : 'text-[#DC5353]'}`}>
                      {member.isActive ? 'Active' : 'Inactive'}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      {member.role === 'staff' && (
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(member)}
                          className="text-xs font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
                        >
                          {member.isActive ? 'Deactivate' : 'Reactivate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                Create Staff Account
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close modal">
                <X className="w-5 h-5 text-[#64748b] dark:text-[#94a3b8]" />
              </button>
            </div>
            <div>
              <label htmlFor="st-name" className="block text-xs font-semibold mb-1">Full Name</label>
              <input
                id="st-name"
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="st-email" className="block text-xs font-semibold mb-1">Official Email</label>
              <input
                id="st-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="st-mobile" className="block text-xs font-semibold mb-1">Mobile</label>
                <input
                  id="st-mobile"
                  type="tel"
                  value={form.mobile}
                  onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
                  className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="st-pw" className="block text-xs font-semibold mb-1">Initial Password</label>
                <input
                  id="st-pw"
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="st-dept" className="block text-xs font-semibold mb-1">Department</label>
              <select
                id="st-dept"
                value={form.departmentId}
                onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}
                className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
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
                Create Staff
              </button>
            </div>
          </form>
        </div>
      )}
    </PortalLayout>
  );
}
