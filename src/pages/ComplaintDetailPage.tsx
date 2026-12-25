import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { CivicMap } from '../components/CivicMap';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';
import {
  formatFullDate,
  getPriorityTextClass,
  getStatusTextClass,
} from '../utils/civicLogic';
import {
  COMPLAINT_STATUSES,
  COMPLAINT_WORKFLOW_STEPS,
  type ComplaintRecord,
  type ComplaintStatus,
  type DepartmentRecord,
  type UserProfile,
} from '../types/civic';

export function ComplaintDetailPage({ complaintId }: { complaintId: string }) {
  const { user, navigate, pushToast, confirm, refreshNotifications } = useApp();
  const [complaint, setComplaint] = useState<ComplaintRecord | null>(null);
  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Staff/Admin action state
  const [nextStatus, setNextStatus] = useState<ComplaintStatus>('Under Review');
  const [statusNote, setStatusNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedStaff, setSelectedStaff] = useState('');
  const [remark, setRemark] = useState('');
  const [remarkInternal, setRemarkInternal] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [aiRefreshing, setAiRefreshing] = useState(false);

  // Citizen feedback state
  const [rating, setRating] = useState(5);
  const [fbComment, setFbComment] = useState('');
  const [confirmedResolved, setConfirmedResolved] = useState(true);

  const isAdmin = user?.role === 'admin';
  const isStaffOrAdmin = user?.role === 'admin' || user?.role === 'staff';

  const loadComplaint = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ complaint: ComplaintRecord }>(`/complaints/${complaintId}`);
      setComplaint(res.complaint);
      setNextStatus(res.complaint.status);
      setSelectedDept(res.complaint.departmentId || '');
      setSelectedStaff(res.complaint.assignedStaffId || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load complaint details.');
    } finally {
      setLoading(false);
    }
  }, [complaintId]);

  useEffect(() => {
    void loadComplaint();
    if (isStaffOrAdmin) {
      apiRequest<{ departments: DepartmentRecord[] }>('/departments')
        .then((res) => setDepartments(res.departments))
        .catch(() => {});
      apiRequest<{ staff: UserProfile[] }>('/users/staff')
        .then((res) => setStaffList(res.staff.filter((s) => s.role === 'staff')))
        .catch(() => {});
    }
  }, [loadComplaint, isStaffOrAdmin]);

  const handleStatusUpdate = async () => {
    if (!complaint) return;
    if (nextStatus === 'Rejected' && !rejectionReason.trim()) {
      pushToast('error', 'Please provide a reason for rejecting this complaint.');
      return;
    }
    setActionBusy(true);
    try {
      await apiRequest(`/complaints/${complaint.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          note: statusNote.trim(),
          rejectionReason: rejectionReason.trim(),
        }),
      });
      pushToast('success', `Status updated to ${nextStatus}.`);
      setStatusNote('');
      setRejectionReason('');
      await loadComplaint();
      void refreshNotifications();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAssign = async () => {
    if (!complaint) return;
    setActionBusy(true);
    try {
      await apiRequest(`/complaints/${complaint.id}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({
          departmentId: selectedDept || null,
          assignedStaffId: selectedStaff || null,
        }),
      });
      pushToast('success', 'Assignment saved and team notified.');
      await loadComplaint();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Assignment failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddRemark = async () => {
    if (!complaint || remark.trim().length < 3) return;
    setActionBusy(true);
    try {
      await apiRequest(`/complaints/${complaint.id}/remarks`, {
        method: 'POST',
        body: JSON.stringify({ note: remark.trim(), isInternal: remarkInternal }),
      });
      setRemark('');
      pushToast('success', remarkInternal ? 'Internal remark recorded.' : 'Update posted to citizen.');
      await loadComplaint();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not add remark.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRefreshAI = async () => {
    if (!complaint) return;
    setAiRefreshing(true);
    try {
      await apiRequest(`/ai/summarize/${complaint.id}`, { method: 'POST' });
      pushToast('success', 'AI triage summary updated.');
      await loadComplaint();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to refresh AI analysis.');
    } finally {
      setAiRefreshing(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaint) return;
    setActionBusy(true);
    try {
      await apiRequest('/feedback', {
        method: 'POST',
        body: JSON.stringify({
          complaintId: complaint.id,
          rating,
          comment: fbComment.trim(),
          confirmedResolved,
        }),
      });
      pushToast(
        'success',
        confirmedResolved
          ? 'Thank you for confirming resolution and sharing feedback.'
          : 'Reopened complaint so the department can revisit this issue.'
      );
      await loadComplaint();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Feedback submission failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!complaint) return;
    const ok = await confirm({
      title: `Delete ${complaint.complaintId}?`,
      description: 'This permanently removes the complaint, its history, and attached feedback.',
      confirmLabel: 'Delete Complaint',
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiRequest(`/complaints/${complaint.id}`, { method: 'DELETE' });
      pushToast('success', 'Complaint deleted.');
      navigate('/admin/complaints');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const workflowIndex = complaint
    ? COMPLAINT_WORKFLOW_STEPS.indexOf(complaint.status)
    : -1;

  return (
    <PortalLayout
      title={complaint ? complaint.complaintId : 'Complaint Details'}
      breadcrumb={`Complaints / ${complaint?.complaintId || 'Loading'}`}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(isStaffOrAdmin ? '/admin/complaints' : '/complaints')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#e5e9f2] dark:border-[#2d354a] rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1b2030]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          {isAdmin && complaint && (
            <button
              type="button"
              onClick={() => void handleDelete()}
              aria-label="Delete complaint"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#DC5353] border border-[#F5C2C2] dark:border-[#5c2838] rounded-lg hover:bg-[#FDF2F2] dark:hover:bg-[#2a1720]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          )}
        </div>
      }
    >
      {loading ? (
        <div className="space-y-4">
          <div className="h-32 rounded-xl bg-white dark:bg-[#131722] animate-pulse" />
          <div className="h-72 rounded-xl bg-white dark:bg-[#131722] animate-pulse" />
        </div>
      ) : error || !complaint ? (
        <div className="p-8 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] text-center">
          <p className="text-sm font-medium text-[#DC5353]">{error || 'Complaint not found.'}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Status Workflow Stepper */}
          <div className="p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-[#64748b] dark:text-[#94a3b8] tabular-nums">
                  {complaint.complaintId} · Reported {formatFullDate(complaint.createdAt)}
                </p>
                <h2 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-[#0f172a] dark:text-[#f1f5f9]">
                  {complaint.title}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#64748b] dark:text-[#94a3b8]">
                  <span>{complaint.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className={getPriorityTextClass(complaint.priority)}>
                    {complaint.priority} Priority
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{complaint.area}</span>
                </div>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">Current Status</p>
                <p className={`text-lg font-bold ${getStatusTextClass(complaint.status)}`}>
                  {complaint.status}
                </p>
              </div>
            </div>

            {complaint.status === 'Rejected' ? (
              <div className="mt-5 p-4 rounded-lg bg-[#FDF2F2] dark:bg-[#2a1720] border border-[#F5C2C2] dark:border-[#5c2838] text-sm text-[#DC5353] dark:text-[#FFB8B8]">
                <span className="font-bold">Rejection reason: </span>
                {complaint.rejectionReason || 'Rejected by municipal review.'}
              </div>
            ) : (
              <ol className="mt-6 grid grid-cols-2 sm:grid-cols-6 gap-2">
                {COMPLAINT_WORKFLOW_STEPS.map((st, idx) => {
                  const completed = idx <= workflowIndex;
                  const current = idx === workflowIndex;
                  return (
                    <li
                      key={st}
                      className={`px-3 py-2.5 rounded-lg border text-center transition-colors ${
                        current
                          ? 'bg-[#4f46e5] text-white border-[#4f46e5] dark:bg-[#6366f1] dark:text-[#ffffff] dark:border-[#818cf8] font-bold'
                          : completed
                            ? 'bg-[#e0e7ff] dark:bg-[#1f2440] text-[#0f172a] dark:text-[#a5b4fc] border-[#c7d2fe] dark:border-[#4f46e5] font-semibold'
                            : 'bg-[#f8f9fc] dark:bg-[#0f131d] text-[#64748b] dark:text-[#94a3b8] border-[#e5e9f2] dark:border-[#1e2433]'
                      }`}
                    >
                      <span className="text-[11px] block truncate">{st}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Main Column */}
            <div className="lg:col-span-7 space-y-6">
              {/* Description & Media */}
              <div className="p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] space-y-4">
                <h3 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                  Complaint description
                </h3>
                <p className="text-sm text-[#0f172a] dark:text-[#e2e8f0] leading-relaxed whitespace-pre-line">
                  {complaint.description}
                </p>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#e5e9f2] dark:border-[#23293a] text-xs">
                  <div>
                    <dt className="text-[#64748b] dark:text-[#94a3b8]">Reported By</dt>
                    <dd className="font-semibold text-[#0f172a] dark:text-[#f1f5f9] mt-0.5">
                      {complaint.citizenName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748b] dark:text-[#94a3b8]">Assigned Department</dt>
                    <dd className="font-semibold text-[#0f172a] dark:text-[#f1f5f9] mt-0.5">
                      {complaint.departmentName || 'Pending assignment'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748b] dark:text-[#94a3b8]">Assigned Officer</dt>
                    <dd className="font-semibold text-[#0f172a] dark:text-[#f1f5f9] mt-0.5">
                      {complaint.assignedStaffName || 'Unassigned'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748b] dark:text-[#94a3b8]">Location</dt>
                    <dd className="font-semibold text-[#0f172a] dark:text-[#f1f5f9] mt-0.5">
                      {complaint.location}
                    </dd>
                  </div>
                </dl>

                {complaint.images.length > 0 && (
                  <div className="pt-4 border-t border-[#e5e9f2] dark:border-[#23293a]">
                    <h4 className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] mb-3">
                      Attached photographs ({complaint.images.length})
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {complaint.images.map((src, i) => (
                        <div
                          key={i}
                          className="rounded-xl overflow-hidden border border-[#e5e9f2] dark:border-[#23293a] bg-[#f1f5f9] dark:bg-[#0f131d] aspect-[4/3]"
                        >
                          <img
                            src={src}
                            alt={`Evidence photo ${i + 1} for ${complaint.complaintId}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {complaint.video && (
                  <div className="pt-4 border-t border-[#e5e9f2] dark:border-[#23293a]">
                    <h4 className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] mb-2">Video attachment</h4>
                    <video
                      src={complaint.video}
                      controls
                      className="w-full max-h-72 rounded-xl border border-[#e5e9f2] dark:border-[#23293a]"
                    />
                  </div>
                )}
              </div>

              {/* Map */}
              <div className="p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                    Reported location
                  </h3>
                  <span className="font-mono text-xs text-[#64748b] dark:text-[#94a3b8] tabular-nums">
                    {complaint.latitude.toFixed(4)}, {complaint.longitude.toFixed(4)}
                  </span>
                </div>
                <CivicMap
                  points={[complaint]}
                  center={[complaint.latitude, complaint.longitude]}
                  zoom={15}
                  heightClass="h-[280px]"
                />
              </div>

              {/* Status Timeline */}
              <div className="p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a]">
                <h3 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9] mb-4">
                  Activity timeline
                </h3>
                <ol className="space-y-4">
                  {(complaint.history || []).map((entry) => (
                    <li
                      key={entry.id}
                      className="pb-4 border-b last:border-b-0 border-[#e5e9f2] dark:border-[#1e2433]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                          {entry.action}
                          {entry.isInternal && (
                            <span className="ml-2 text-[11px] font-medium text-[#B45309]">
                              (Internal note)
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap tabular-nums">
                          {formatFullDate(entry.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#475569] dark:text-[#94a3b8]">
                        {entry.note}
                      </p>
                      <p className="mt-1 text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                        {entry.actorName} · {entry.actorRole}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Right Sidebar Column */}
            <div className="lg:col-span-5 space-y-6">
              {/* AI Triage Panel */}
              <div className="p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f1f5f9] inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc]" />
                    AI triage summary
                  </h3>
                  {isStaffOrAdmin && (
                    <button
                      type="button"
                      onClick={() => void handleRefreshAI()}
                      disabled={aiRefreshing}
                      className="text-xs font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline disabled:opacity-50"
                    >
                      {aiRefreshing ? 'Analyzing...' : 'Re-analyze'}
                    </button>
                  )}
                </div>

                {complaint.aiClassification ? (
                  <div className="text-xs space-y-2 text-[#475569] dark:text-[#94a3b8]">
                    <p className="leading-relaxed">{complaint.aiClassification.summary}</p>
                    <div className="pt-2 border-t border-[#e5e9f2] dark:border-[#1e2433] space-y-1">
                      <p>
                        <span className="text-[#64748b] dark:text-[#94a3b8]">Suggested category: </span>
                        <span className="font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
                          {complaint.aiClassification.suggestedCategory}
                        </span>
                      </p>
                      <p>
                        <span className="text-[#64748b] dark:text-[#94a3b8]">Suggested urgency: </span>
                        <span className="font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
                          {complaint.aiClassification.suggestedPriority}
                        </span>
                      </p>
                      <p>
                        <span className="text-[#64748b] dark:text-[#94a3b8]">Spam assessment: </span>
                        <span className="font-semibold capitalize">
                          {complaint.aiClassification.spamLikelihood}
                        </span>{' '}
                        — {complaint.aiClassification.spamReason}
                      </p>
                      {complaint.aiClassification.duplicateWarning && (
                        <p className="text-[#B45309] dark:text-[#FCD96B] font-medium">
                          Potential duplicate(s): {complaint.aiClassification.duplicateCandidateIds.join(', ')}
                        </p>
                      )}
                      <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] pt-1">
                        Engine: {complaint.aiClassification.source === 'gemini' ? 'Gemini AI' : 'Rule-based fallback'} · Advisory only
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">No analysis recorded yet.</p>
                )}
              </div>

              {/* Staff / Admin Management Controls */}
              {isStaffOrAdmin && (
                <div className="p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] space-y-5">
                  <h3 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                    Manage complaint
                  </h3>

                  {isAdmin && (
                    <div className="space-y-3 pb-5 border-b border-[#e5e9f2] dark:border-[#23293a]">
                      <p className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">Department assignment</p>
                      <select
                        value={selectedDept}
                        onChange={(e) => setSelectedDept(e.target.value)}
                        aria-label="Select department"
                        className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
                      >
                        <option value="">Unassigned</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={selectedStaff}
                        onChange={(e) => setSelectedStaff(e.target.value)}
                        aria-label="Select staff member"
                        className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
                      >
                        <option value="">Assign staff later</option>
                        {staffList.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.fullName} ({s.departmentName || 'Staff'})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleAssign()}
                        disabled={actionBusy}
                        className="w-full py-2 text-xs font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg transition-colors"
                      >
                        Save Assignment
                      </button>
                    </div>
                  )}

                  <div className="space-y-3 pb-5 border-b border-[#e5e9f2] dark:border-[#23293a]">
                    <p className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">Update status</p>
                    <select
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                      aria-label="Select next complaint status"
                      className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
                    >
                      {COMPLAINT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    {nextStatus === 'Rejected' ? (
                      <textarea
                        rows={2}
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="Required: explain why this complaint is rejected..."
                        className="w-full rounded-lg border border-[#F5C2C2] dark:border-[#5c2838] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
                      />
                    ) : (
                      <input
                        type="text"
                        value={statusNote}
                        onChange={(e) => setStatusNote(e.target.value)}
                        placeholder="Optional update note for citizen..."
                        className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => void handleStatusUpdate()}
                      disabled={actionBusy}
                      className="w-full py-2 text-xs font-semibold text-white bg-[#4f46e5] hover:bg-[#4338ca] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg transition-colors"
                    >
                      Update Status
                    </button>
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">Add remark</p>
                    <textarea
                      rows={2}
                      value={remark}
                      onChange={(e) => setRemark(e.target.value)}
                      placeholder="Write a progress note or internal comment..."
                      className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
                    />
                    <label className="flex items-center gap-2 text-xs text-[#475569] dark:text-[#94a3b8]">
                      <input
                        type="checkbox"
                        checked={remarkInternal}
                        onChange={(e) => setRemarkInternal(e.target.checked)}
                        className="rounded border-[#e5e9f2]"
                      />
                      Internal staff remark (hidden from citizen)
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleAddRemark()}
                      disabled={actionBusy || remark.trim().length < 3}
                      className="w-full py-2 text-xs font-semibold text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e9f2] dark:border-[#2d354a] rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1b2030] disabled:opacity-50"
                    >
                      Post Remark
                    </button>
                  </div>
                </div>
              )}

              {/* Citizen Feedback Section */}
              {complaint.feedback ? (
                <div className="p-6 rounded-xl bg-[#eef2ff] dark:bg-[#0e1118] border border-[#c7d2fe] dark:border-[#23293a]">
                  <div className="flex items-center gap-2 text-[#21976B]">
                    <CheckCircle2 className="w-5 h-5" />
                    <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                      Citizen feedback submitted
                    </h3>
                  </div>
                  <div className="mt-3 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= complaint.feedback!.rating
                            ? 'fill-[#F2A93B] text-[#F2A93B]'
                            : 'text-[#CBD5E1]'
                        }`}
                      />
                    ))}
                    <span className="ml-2 text-xs font-mono font-semibold tabular-nums">
                      {complaint.feedback.rating}/5
                    </span>
                  </div>
                  {complaint.feedback.comment && (
                    <p className="mt-2 text-sm text-[#0f172a] dark:text-[#e0e7ff]">
                      &ldquo;{complaint.feedback.comment}&rdquo;
                    </p>
                  )}
                  <p className="mt-2 text-xs text-[#64748b] dark:text-[#94a3b8]">
                    Resolution confirmed: {complaint.feedback.confirmedResolved ? 'Yes' : 'No'}
                  </p>
                </div>
              ) : (
                complaint.status === 'Resolved' &&
                user?.id === complaint.userId && (
                  <form
                    onSubmit={handleFeedbackSubmit}
                    className="p-6 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] space-y-4"
                  >
                    <h3 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                      Rate the resolution
                    </h3>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          aria-label={`Rate ${n} stars`}
                          className="p-1"
                        >
                          <Star
                            className={`w-6 h-6 transition-colors ${
                              n <= rating
                                ? 'fill-[#F2A93B] text-[#F2A93B]'
                                : 'text-[#CBD5E1] hover:text-[#F2A93B]'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={3}
                      value={fbComment}
                      onChange={(e) => setFbComment(e.target.value)}
                      placeholder="Share feedback on repair quality and timeliness..."
                      className="w-full rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] bg-white dark:bg-[#0f131d] px-3 py-2 text-sm"
                    />
                    <label className="flex items-center gap-2 text-xs text-[#0f172a] dark:text-[#e0e7ff]">
                      <input
                        type="checkbox"
                        checked={confirmedResolved}
                        onChange={(e) => setConfirmedResolved(e.target.checked)}
                      />
                      Confirm this issue has actually been resolved on site
                    </label>
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="w-full py-2.5 text-sm font-semibold text-white bg-[#4f46e5] hover:bg-[#4f46e5] dark:bg-[#6366f1] dark:hover:bg-[#818cf8] dark:text-[#ffffff] rounded-lg"
                    >
                      Submit Feedback
                    </button>
                  </form>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
