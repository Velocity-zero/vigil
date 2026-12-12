import { useCallback, useEffect, useState } from 'react';
import { Activity, Database, RefreshCw, Shield } from 'lucide-react';
import { fetchHealthStatus } from './services/apiClient';

export function App() {
  const [health, setHealth] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadHealthStatus = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');

    try {
      const data = await fetchHealthStatus();
      setHealth(data);
    } catch (error) {
      setHealth(null);
      setErrorMessage(error.response?.data?.error || error.message || 'Unable to reach API');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealthStatus();
  }, [loadHealthStatus]);

  const isSystemOnline = health?.status === 'ok';
  const isDatabaseConnected = health?.database === 'connected';

  const statusBadgeText = isLoading
    ? 'Vigil — Checking System Status...'
    : isSystemOnline && isDatabaseConnected
      ? 'Vigil — System Online / Database Connected'
      : isSystemOnline
        ? 'Vigil — System Online / Database Disconnected'
        : 'Vigil — System Offline / API Unreachable';

  return (
    <main className="min-h-screen bg-black text-white flex flex-col items-center justify-center px-6 py-12">
      <section className="w-full max-w-xl border border-white/20 bg-neutral-950 p-8">
        <header className="flex items-center justify-between border-b border-white/15 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center border border-white bg-white text-black">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">Vigil</h1>
              <p className="text-xs uppercase tracking-widest text-neutral-400">
                Webhook Ingest &amp; Dead-Letter Replay Console
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadHealthStatus}
            disabled={isLoading}
            className="inline-flex items-center gap-2 border border-white/25 px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-white transition hover:bg-white hover:text-black disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </header>

        <div className="mt-8 space-y-6">
          <div className="border border-white/20 bg-black p-4">
            <div className="flex items-center gap-3">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  isLoading
                    ? 'bg-neutral-500 animate-pulse'
                    : isSystemOnline && isDatabaseConnected
                      ? 'bg-white'
                      : 'border border-white bg-black'
                }`}
              />
              <span className="font-mono text-sm font-medium">{statusBadgeText}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="border border-white/15 p-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-neutral-400">
                <Activity className="h-4 w-4 text-white" />
                API Server
              </div>
              <p className="mt-2 font-mono text-sm">
                {isLoading ? 'Checking...' : isSystemOnline ? 'Online (200 OK)' : 'Offline'}
              </p>
            </div>

            <div className="border border-white/15 p-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-neutral-400">
                <Database className="h-4 w-4 text-white" />
                MongoDB
              </div>
              <p className="mt-2 font-mono text-sm">
                {isLoading
                  ? 'Checking...'
                  : isDatabaseConnected
                    ? 'Connected'
                    : 'Disconnected'}
              </p>
            </div>
          </div>

          {errorMessage && (
            <div className="border border-white/30 bg-black p-4 font-mono text-xs text-neutral-300">
              Connection error: {errorMessage}
            </div>
          )}

          <footer className="flex items-center justify-between border-t border-white/15 pt-4 font-mono text-xs text-neutral-500">
            <span>GET /api/health</span>
            <span>{health?.timestamp ? `Checked ${health.timestamp}` : 'Awaiting response'}</span>
          </footer>
        </div>
      </section>
    </main>
  );
}

export default App;
