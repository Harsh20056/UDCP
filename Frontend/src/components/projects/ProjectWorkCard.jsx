import { useState } from 'react';
import { Hammer } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance.js';
import { ENDPOINTS } from '../../api/endpoints.js';
import { useAuth } from '../../hooks/useAuth.js';
import { can } from '../../utils/permissions.js';
import { serverMessage } from '../../utils/serverMessage.js';
import { formatCurrency } from '../../utils/formatters.js';

const NEXT_STAGE = {
  APPROVED: { status: 'SCHEDULED', label: 'Mark as scheduled', hint: 'Approved. Mark it as scheduled once the work has a fixed date.' },
  SCHEDULED: { status: 'IN_PROGRESS', label: 'Start work', hint: 'Scheduled. Start it when work begins on site.' },
  IN_PROGRESS: { status: 'COMPLETED', label: 'Mark as completed', hint: 'Completing sets the progress to 100%.' },
};

const inputClass = 'w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary disabled:opacity-60';
const primaryButton = 'w-full px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60';

/** Moves a project on: sending it in again, the stages after approval, progress and spending. */
export default function ProjectWorkCard({ project, rejectionReason, onChanged }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState(String(project.progressPercent));
  const [spent, setSpent] = useState(String(project.budgetUtilized));

  const canSubmit = ['DRAFT', 'REJECTED'].includes(project.status) && can(user, 'project:edit', { project });
  const canAdvance = can(user, 'project:edit:status', { project });
  const next = canAdvance ? NEXT_STAGE[project.status] : null;
  const started = ['IN_PROGRESS', 'COMPLETED'].includes(project.status);
  const completed = project.status === 'COMPLETED';

  if (!canSubmit && !next && !started) return null;

  const send = async (url, body) => {
    setBusy(true);
    setError(null);
    try {
      const { data } = await axiosInstance.post(url, body);
      setProgress(String(data.progressPercent));
      setSpent(String(data.budgetUtilized));
      onChanged();
    } catch (err) {
      setError(serverMessage(err, 'Could not save this. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const saveProgress = (e) => {
    e.preventDefault();
    send(ENDPOINTS.PROJECT_PROGRESS(project.id), {
      ...(!completed && { progressPercent: Number(progress) }),
      budgetUtilized: Number(spent),
    });
  };

  const unchanged = Number(progress) === project.progressPercent && Number(spent) === project.budgetUtilized;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Hammer className="w-5 h-5 text-slate-600 dark:text-slate-400" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{canSubmit ? 'Send for Approval' : 'Work Progress'}</h2>
      </div>

      {canSubmit && (
        <>
          {project.status === 'REJECTED' && (
            <p className="text-sm text-slate-700 dark:text-slate-300 break-words">
              This project was rejected{rejectionReason ? <>: “{rejectionReason}”</> : '.'} Edit it if needed, then send it in again.
            </p>
          )}
          <button type="button" disabled={busy} onClick={() => send(ENDPOINTS.PROJECT_SUBMIT(project.id))} className={primaryButton}>
            {project.status === 'REJECTED' ? 'Send in again' : 'Send for approval'}
          </button>
        </>
      )}

      {started && (
        <div>
          <div className="flex justify-between text-sm mb-1.5">
            <span className="text-slate-600 dark:text-slate-400">Work done</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">{project.progressPercent}%</span>
          </div>
          <div className="bg-slate-100 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
            <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${project.progressPercent}%` }} />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            {formatCurrency(project.budgetUtilized)} spent of {formatCurrency(project.budget)}
          </p>
          {project.budgetUtilized > project.budget && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400 mt-1">
              Over budget by {formatCurrency(project.budgetUtilized - project.budget)}
            </p>
          )}
        </div>
      )}

      {started && canAdvance && (
        <form onSubmit={saveProgress} className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-3">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block space-y-1.5">
              <span className="block">Work done (%)</span>
              <input type="number" min="0" max="100" step="1" required disabled={completed} value={progress} onChange={(e) => setProgress(e.target.value)} className={inputClass} />
            </label>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block space-y-1.5">
              <span className="block">Spent so far (₹)</span>
              <input type="number" min="0" max="1000000000000" step="0.01" required value={spent} onChange={(e) => setSpent(e.target.value)} className={inputClass} />
            </label>
          </div>
          <button type="submit" disabled={busy || unchanged} className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60">
            Save progress
          </button>
        </form>
      )}

      {next && (
        <div className={started ? 'pt-4 border-t border-slate-100 dark:border-slate-800' : ''}>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">{next.hint}</p>
          <button type="button" disabled={busy} onClick={() => send(ENDPOINTS.PROJECT_STATUS(project.id), { status: next.status })} className={primaryButton}>
            {next.label}
          </button>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
