import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { PortalLayout } from '../components/PortalLayout';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/api';
import { formatRelativeDate } from '../utils/civicLogic';
import type { FeedbackRecord } from '../types/civic';

export function FeedbackPage() {
  const { navigate } = useApp();
  const [feedback, setFeedback] = useState<FeedbackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [minRating, setMinRating] = useState<number>(0);

  useEffect(() => {
    setLoading(true);
    apiRequest<{ feedback: FeedbackRecord[] }>('/feedback')
      .then((res) => setFeedback(res.feedback))
      .catch(() => setFeedback([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = feedback.filter((f) => f.rating >= minRating);
  const avg =
    feedback.length > 0
      ? (feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length).toFixed(1)
      : '—';

  return (
    <PortalLayout title="User Feedback" breadcrumb="Administration / Citizen Ratings">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-2">
          {[0, 5, 4, 3].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setMinRating(r)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                minRating === r
                  ? 'bg-[#4f46e5] text-white'
                  : 'bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] text-[#475569] dark:text-[#94a3b8]'
              }`}
            >
              {r === 0 ? 'All Ratings' : `${r}+ Stars`}
            </button>
          ))}
        </div>
        <p className="text-xs font-mono text-[#64748b] dark:text-[#94a3b8] tabular-nums">
          Average rating: {avg} / 5 ({feedback.length} total)
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-white dark:bg-[#131722] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
          No feedback entries match the selected filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((fb) => (
            <div
              key={fb.id}
              className="p-5 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => navigate(`/complaints/${fb.complaintId}`)}
                    className="font-mono text-xs font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline tabular-nums"
                  >
                    {fb.complaintCode}
                  </button>
                  <p className="text-sm font-bold text-[#0f172a] dark:text-[#f1f5f9] mt-0.5">
                    {fb.complaintTitle}
                  </p>
                </div>
                <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap tabular-nums">
                  {formatRelativeDate(fb.createdAt)}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`w-4 h-4 ${
                      n <= fb.rating ? 'fill-[#F2A93B] text-[#F2A93B]' : 'text-[#CBD5E1]'
                    }`}
                  />
                ))}
                <span className="ml-2 text-xs text-[#64748b] dark:text-[#94a3b8]">
                  {fb.confirmedResolved ? 'Confirmed resolved' : 'Reopened'}
                </span>
              </div>

              {fb.comment && (
                <p className="text-sm text-[#0f172a] dark:text-[#e0e7ff] leading-relaxed">
                  &ldquo;{fb.comment}&rdquo;
                </p>
              )}

              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] pt-2 border-t border-[#e5e9f2] dark:border-[#1e2433]">
                {fb.userName} · {fb.departmentName || 'Municipal Service'}
              </p>
            </div>
          ))}
        </div>
      )}
    </PortalLayout>
  );
}
