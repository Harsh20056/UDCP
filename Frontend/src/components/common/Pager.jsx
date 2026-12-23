/** Previous and next buttons for a list that comes in pages. Shows nothing for a single page. */
export default function Pager({ page, limit, total, onChange }) {
  const pages = Math.ceil(total / limit);
  if (pages <= 1) return null;
  const buttonClass = 'px-3 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50';
  return (
    <div className="flex items-center justify-between gap-3 pt-2">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className={buttonClass}>Previous</button>
      <span className="text-sm text-slate-500 dark:text-slate-400">Page {page} of {pages}</span>
      <button type="button" disabled={page >= pages} onClick={() => onChange(page + 1)} className={buttonClass}>Next</button>
    </div>
  );
}
