import { useSyncExternalStore } from 'react';
import { analyticsChoice } from '../../utils/analytics.js';

/** Asks once whether the visit may be counted. Nothing is loaded from Google before that. */
export function AnalyticsBanner() {
  const choice = useSyncExternalStore(analyticsChoice.subscribe, analyticsChoice.get);
  if (!analyticsChoice.enabled || choice) return null;

  const button = 'px-4 py-2 rounded-lg text-sm font-semibold transition-colors border';
  return (
    <section
      aria-label="Visit statistics"
      className="pointer-events-auto w-full max-w-xl flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 shadow-lg"
    >
      <p className="text-sm text-slate-700 dark:text-slate-200 flex-1">
        May we count your visit with Google Analytics? It uses cookies. We never send your name, email or anything you type.
      </p>
      <div className="flex gap-2 shrink-0">
        <button type="button" onClick={() => analyticsChoice.set('no')} className={`${button} border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800`}>
          No thanks
        </button>
        <button type="button" onClick={() => analyticsChoice.set('yes')} className={`${button} border-primary-700 bg-primary-700 text-white hover:bg-primary-600`}>
          Allow
        </button>
      </div>
    </section>
  );
}

/** Lets people change their mind later. */
export function AnalyticsChoiceLink({ className }) {
  if (!analyticsChoice.enabled) return null;
  return (
    <button type="button" onClick={() => analyticsChoice.set(null)} className={className}>
      Visit statistics
    </button>
  );
}
