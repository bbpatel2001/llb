import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, MessageSquare, Send, Trash2 } from 'lucide-react';
import { adminFeedbackApi } from '@/lib/api';
import { ErrorMessage, LoadingSpinner } from '@/components';
import { formatDateTime, getErrorMessage } from '@/lib/utils';

type FeedbackItem = {
  _id: string;
  name: string;
  email: string;
  category: 'general' | 'bug' | 'content' | 'suggestion' | 'account';
  message: string;
  questionId?: string;
  status: 'new' | 'reviewed' | 'resolved';
  adminReply?: string;
  repliedAt?: string;
  createdAt: string;
};

const CATEGORIES = [
  { value: '', label: 'All topics' },
  { value: 'suggestion', label: 'Suggestions' },
  { value: 'content', label: 'Content / Q&A' },
  { value: 'general', label: 'General' },
  { value: 'bug', label: 'Bug reports' },
  { value: 'account', label: 'Account help' },
];

const STATUS_BADGE: Record<FeedbackItem['status'], string> = {
  new: 'bg-amber-50 text-amber-800 border-amber-200',
  reviewed: 'bg-blue-50 text-blue-700 border-blue-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export function AdminFeedbackPage() {
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [category, setCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await adminFeedbackApi.getAll({
        category: category || undefined,
        status: statusFilter || undefined,
      });
      setItems(res.data.feedback || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [category, statusFilter]);

  const saveReply = async (item: FeedbackItem) => {
    const reply = (replyDrafts[item._id] ?? item.adminReply ?? '').trim();
    if (!reply) return;
    try {
      setBusyId(item._id);
      setError(null);
      const res = await adminFeedbackApi.update(item._id, { adminReply: reply, status: 'reviewed' });
      setItems((prev) => prev.map((entry) => (entry._id === item._id ? res.data.feedback : entry)));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const updateStatus = async (item: FeedbackItem, status: FeedbackItem['status']) => {
    try {
      setBusyId(item._id);
      setError(null);
      const res = await adminFeedbackApi.update(item._id, { status });
      setItems((prev) => prev.map((entry) => (entry._id === item._id ? res.data.feedback : entry)));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const removeItem = async (item: FeedbackItem) => {
    if (!window.confirm(`Delete message from "${item.name}"?`)) return;
    try {
      setBusyId(item._id);
      setError(null);
      await adminFeedbackApi.remove(item._id);
      setItems((prev) => prev.filter((entry) => entry._id !== item._id));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Support &amp; Suggestions Inbox</h1>
          <p className="mt-1 text-sm text-gray-600">
            View, reply to, resolve, and delete contact messages and question/answer suggestions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {CATEGORIES.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="reviewed">Reviewed</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      </header>

      {error && <ErrorMessage message={error} />}

      {loading ? (
        <LoadingSpinner />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          <MessageSquare className="mx-auto mb-2 h-8 w-8 text-slate-300" aria-hidden="true" />
          No messages found.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <article key={item._id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">{item.name}</h2>
                    <span className="text-xs text-slate-500">&lt;{item.email}&gt;</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                      {item.category}
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[item.status]}`}>
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(item.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  {item.questionId && (
                    <Link
                      to={`/questions/${item.questionId}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-primary-200 bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700 hover:bg-primary-100"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      View question
                    </Link>
                  )}
                  {item.status !== 'resolved' && (
                    <button
                      type="button"
                      disabled={busyId === item._id}
                      onClick={() => void updateStatus(item, 'resolved')}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark resolved
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === item._id}
                    onClick={() => void removeItem(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>

              <p className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
                {item.message}
              </p>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <textarea
                  rows={2}
                  value={replyDrafts[item._id] ?? item.adminReply ?? ''}
                  onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [item._id]: e.target.value }))}
                  placeholder="Write an internal note or reply…"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={busyId === item._id}
                  onClick={() => void saveReply(item)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-800 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Save reply
                </button>
              </div>
              {item.repliedAt && (
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Last reply saved {formatDateTime(item.repliedAt)}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
