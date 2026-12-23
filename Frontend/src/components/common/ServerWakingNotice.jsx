import { useSyncExternalStore } from 'react';
import { slowRequests } from '../../api/slowRequests.js';
import LoadingSpinner from './LoadingSpinner.jsx';

// The free server sleeps when nobody uses it, and the first visitor waits while it starts
export default function ServerWakingNotice() {
  const waiting = useSyncExternalStore(slowRequests.subscribe, slowRequests.any);

  return (
    <div role="status" className="fixed bottom-4 inset-x-4 z-[60] flex justify-center pointer-events-none">
      {waiting && (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 shadow-lg">
          <LoadingSpinner size="sm" />
          <p className="text-sm text-slate-700 dark:text-slate-200">
            <span className="font-semibold">Waking up the server…</span> This can take up to a minute after a quiet period.
          </p>
        </div>
      )}
    </div>
  );
}
