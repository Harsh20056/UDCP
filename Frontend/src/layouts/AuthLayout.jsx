import PageOutlet from './components/PageOutlet.jsx';

export default function AuthLayout() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
      <PageOutlet />
    </div>
  );
}
