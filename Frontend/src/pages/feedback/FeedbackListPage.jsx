import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, Mail, MessageSquare, Phone, User } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance.js';
import { ENDPOINTS } from '../../api/endpoints.js';
import DepartmentTag from '../../components/common/DepartmentTag.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import Pager from '../../components/common/Pager.jsx';
import { FEEDBACK_CATEGORIES } from '../../config/constants.js';
import { ROUTES } from '../../routes/routeConfig.js';
import { formatDate, timeAgo } from '../../utils/dateUtils.js';
import { serverMessage } from '../../utils/serverMessage.js';

const LIMIT = 20;
const TABS = [['NEW', 'New'], ['REVIEWED', 'Reviewed'], ['', 'All']];

export default function FeedbackListPage() {
  const [items, setItems] = useState(null);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState('NEW');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await axiosInstance.get(ENDPOINTS.FEEDBACK, { params: { status, page, limit: LIMIT } });
      setItems(res.data.data);
      setTotal(res.data.total);
    } catch (err) {
      setItems(prev => prev || []);
      setError(serverMessage(err, 'Could not load the feedback. Please refresh the page.'));
    }
  }, [status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const markReviewed = async (id) => {
    setBusyId(id);
    setError(null);
    try {
      await axiosInstance.post(ENDPOINTS.FEEDBACK_REVIEW(id));
    } catch (err) {
      setError(serverMessage(err, 'Could not mark this as reviewed. Please try again.'));
    }
    // Go back a page if that was the last one on it
    if (status === 'NEW' && items.length === 1 && page > 1) setPage(page - 1);
    else await load();
    setBusyId(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Citizen Feedback</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">What citizens sent through the public portal.</p>
      </div>

      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800">
        {TABS.map(([key, label]) => (
          <button
            key={label}
            type="button"
            onClick={() => { setStatus(key); setPage(1); }}
            className={`px-4 py-2 border-b-2 text-sm font-semibold transition-colors ${
              status === key
                ? 'border-primary text-primary dark:text-primary-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {!items ? (
        <div className="py-12 flex justify-center"><LoadingSpinner /></div>
      ) : items.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
          <p className="text-sm text-slate-600 dark:text-slate-400">{status === 'NEW' ? 'No new feedback.' : 'No feedback here yet.'}</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {items.map((f) => (
            <li key={f.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300">{FEEDBACK_CATEGORIES[f.category]}</span>
                {f.department && <DepartmentTag department={f.department} size="xs" />}
                <span className="text-xs text-slate-500 dark:text-slate-400 ml-auto">{timeAgo(f.createdAt)}</span>
              </div>

              <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line break-words">{f.message}</p>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                About: {f.projectId
                  ? <Link to={ROUTES.PROJECT_DETAILS(f.projectId)} className="font-semibold text-primary dark:text-primary-400 hover:underline">{f.projectName}</Link>
                  : 'the portal in general'}
              </p>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 flex-1 min-w-0">
                  <span className="flex items-center gap-1 break-all"><User className="w-3.5 h-3.5 shrink-0" />{f.name || 'Anonymous'}</span>
                  {f.email && <span className="flex items-center gap-1 break-all"><Mail className="w-3.5 h-3.5 shrink-0" />{f.email}</span>}
                  {f.phone && <span className="flex items-center gap-1 break-all"><Phone className="w-3.5 h-3.5 shrink-0" />{f.phone}</span>}
                </div>
                {f.reviewedAt ? (
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-green-700 dark:text-green-400">
                    <CheckCircle className="w-4 h-4" /> Reviewed by {f.reviewedByName || 'staff'} on {formatDate(f.reviewedAt)}
                  </span>
                ) : (
                  <button type="button" disabled={busyId === f.id} onClick={() => markReviewed(f.id)} className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60">
                    Mark as reviewed
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pager page={page} limit={LIMIT} total={total} onChange={setPage} />
    </div>
  );
}
