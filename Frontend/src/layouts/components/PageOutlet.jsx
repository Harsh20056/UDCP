import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';

// Shows the current page, with a spinner while its code downloads.
// The key matters: without it React keeps showing the previous page until the new one
// has arrived, so on a slow connection a click would seem to do nothing.
export default function PageOutlet() {
  const { pathname } = useLocation();

  return (
    <Suspense key={pathname} fallback={<LoadingSpinner size="lg" label="Loading page…" className="py-24" />}>
      <Outlet />
    </Suspense>
  );
}
