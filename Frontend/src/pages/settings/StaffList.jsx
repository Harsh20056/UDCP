import { useCallback, useEffect, useState } from 'react';
import axiosInstance from '../../api/axiosInstance.js';
import { ENDPOINTS } from '../../api/endpoints.js';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import Pager from '../../components/common/Pager.jsx';
import { DEPARTMENT_LIST, ROLES, ROLE_LABELS } from '../../config/constants.js';
import { serverMessage } from '../../utils/serverMessage.js';

const LIMIT = 10;
const STAFF_ROLES = [ROLES.DEPARTMENT_PLANNER, ROLES.APPROVER, ROLES.FIELD_ENGINEER];

const STATUS = {
  ACTIVE: { label: 'Active', className: 'bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-400' },
  DISABLED: { label: 'Stopped', className: 'bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400' },
  PENDING_APPROVAL: { label: 'Waiting for approval', className: 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400' },
  REJECTED: { label: 'Rejected', className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' },
};

const fieldClass = 'h-9 px-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60';

/** Why an account can't be changed here, or null if it can. */
function lockedReason(account) {
  if (account.role === ROLES.ADMIN) return 'Admin accounts can’t be changed here.';
  if (account.isDemo) return 'Shared demo account, so it can’t be changed.';
  if (account.status === 'PENDING_APPROVAL') return 'Approve or reject this account above.';
  if (account.status === 'REJECTED') return 'This account was rejected.';
  return null;
}

/** Every account. `refreshKey` changes when an account is approved or rejected elsewhere on the page. */
export default function StaffList({ refreshKey }) {
  const [accounts, setAccounts] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    try {
      const res = await axiosInstance.get(ENDPOINTS.USERS, { params: { search: appliedSearch, status, page, limit: LIMIT } });
      setAccounts(res.data.data);
      setTotal(res.data.total);
    } catch (err) {
      setAccounts(prev => prev || []);
      setError(serverMessage(err, 'Could not load the accounts. Please refresh the page.'));
    }
  }, [appliedSearch, status, page]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const change = async (account, changes) => {
    setBusyId(account.id);
    setError(null);
    try {
      const { data } = await axiosInstance.patch(ENDPOINTS.USER(account.id), changes);
      setAccounts(prev => prev.map(a => (a.id === account.id ? { ...a, ...data } : a)));
    } catch (err) {
      setError(serverMessage(err, 'Could not change this account. Please try again.'));
      await load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
      <div>
        <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">All Accounts</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Changes apply at once, and the person has to log in again.</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="search"
          aria-label="Search by name or email"
          placeholder="Search by name or email"
          maxLength={100}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${fieldClass} sm:flex-1`}
        />
        <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={fieldClass}>
          <option value="">All statuses</option>
          {Object.entries(STATUS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>

      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {!accounts ? (
        <div className="py-8 flex justify-center"><LoadingSpinner /></div>
      ) : accounts.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">No accounts match.</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {accounts.map((account) => {
            const locked = lockedReason(account);
            const isStaff = STAFF_ROLES.includes(account.role);
            const busy = busyId === account.id;
            const stopped = account.status === 'DISABLED';
            return (
              <li key={account.id} className="py-4 flex flex-col xl:flex-row xl:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-200 break-words min-w-0">{account.name}</span>
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${STATUS[account.status].className}`}>{STATUS[account.status].label}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 break-all">{account.email}</p>
                  {(locked || !isStaff) && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {[ROLE_LABELS[account.role], account.department].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>

                {locked ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic">{locked}</p>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {isStaff && (
                      <>
                        <select aria-label={`Role of ${account.name}`} disabled={busy} value={account.role} onChange={(e) => change(account, { role: e.target.value })} className={fieldClass}>
                          {STAFF_ROLES.map(role => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                        </select>
                        <select aria-label={`Department of ${account.name}`} disabled={busy} value={account.department || ''} onChange={(e) => change(account, { department: e.target.value })} className={fieldClass}>
                          {!account.department && <option value="" disabled>No department</option>}
                          {DEPARTMENT_LIST.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => change(account, { status: stopped ? 'ACTIVE' : 'DISABLED' })}
                      className={`h-9 px-3 rounded-lg border text-sm font-semibold transition-colors disabled:opacity-60 ${
                        stopped
                          ? 'border-green-300 text-green-700 hover:bg-green-50 dark:border-green-900 dark:text-green-400 dark:hover:bg-green-950/30'
                          : 'border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/40 dark:text-red-400 dark:hover:bg-red-950/20'
                      }`}
                    >
                      {stopped ? 'Allow again' : 'Stop account'}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Pager page={page} limit={LIMIT} total={total} onChange={setPage} />
    </section>
  );
}
