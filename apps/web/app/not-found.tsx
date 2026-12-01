import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <div className="app-mono rounded-full border border-[#3ae484]/35 bg-[#3ae484]/12 px-4 py-1 text-xs font-semibold uppercase tracking-widest">
        <span className="app-gradient-text">404 Not Found</span>
      </div>
      <h1 className="app-display mt-4 text-4xl font-semibold text-[var(--c-text)] sm:text-5xl">
        Page not found
      </h1>
      <p className="mt-4 max-w-md text-base text-[var(--c-muted)]">
        The page you are looking for does not exist or has been moved. Keep your streak going on your dashboard.
      </p>
      <div className="mt-8">
        <Link
          href="/dashboard"
          className="app-btn app-btn-primary px-6 py-3.5 text-sm"
        >
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}

