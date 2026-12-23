// Shown when a page crashes or its code can't be downloaded, for example when
// the connection drops or a new version of the site was released meanwhile
export default function PageErrorPage() {
  return (
    <div role="alert" className="flex flex-col items-center justify-center text-center px-4 py-24">
      <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-200 mb-2">This page could not be opened</h1>
      <p className="text-slate-500 dark:text-slate-400 mb-6 max-w-md">
        Your connection may have dropped, or the site was just updated. Reloading usually fixes it.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="px-6 py-2.5 rounded-lg text-sm font-medium bg-primary-700 text-white hover:bg-primary-600"
      >
        Reload
      </button>
    </div>
  );
}
