import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('StudySprint caught uncaught runtime error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-100 p-6 text-zinc-900 dark:bg-[#0B0B0E] dark:text-zinc-100">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-xl dark:border-zinc-800 dark:bg-[#141418]">
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
              StudySprint Recovery
            </h2>
            <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
              {this.state.error?.message || 'An unexpected rendering error occurred.'}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  window.location.reload();
                }}
                className="w-full rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500"
              >
                Reload StudySprint
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem('studysprint_terms_accepted_v1', 'true');
                  } catch {
                    // Ignore storage restrictions
                  }
                  window.location.reload();
                }}
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Reset to Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

if (typeof window !== 'undefined') {
  // Recover automatically once if a newly published deployment invalidated a cached chunk
  window.addEventListener('vite:preloadError', () => {
    try {
      const key = 'studysprint_chunk_reload_guard';
      const last = Number(window.sessionStorage.getItem(key) || '0');
      if (Date.now() - last > 10000) {
        window.sessionStorage.setItem(key, String(Date.now()));
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  );
  if (typeof window !== 'undefined') {
    (window as unknown as { __ssBootMounted?: boolean }).__ssBootMounted = true;
  }
}

// Safely register PWA Service Worker only in supported production browser runtimes
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  import.meta.env.PROD &&
  !window.location.hostname.includes('run.app')
) {
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      try {
        registerSW({ immediate: true });
      } catch (err) {
        console.warn('PWA service worker registration skipped:', err);
      }
    })
    .catch(() => {});
}
