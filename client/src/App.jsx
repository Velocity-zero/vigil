import { useCallback, useEffect, useState } from 'react';
import { Activity, Database, LogOut, RefreshCw, Shield, User as UserIcon } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import { fetchHealthStatus } from './services/apiClient';

function AuthenticatedShell() {
  const { user, logout } = useAuth();
  const [health, setHealth] = useState(null);
  const [isLoadingHealth, setIsLoadingHealth] = useState(true);
  const [healthError, setHealthError] = useState('');

  const loadHealthStatus = useCallback(async () => {
    setIsLoadingHealth(true);
    setHealthError('');

    try {
      const data = await fetchHealthStatus();
      setHealth(data);
    } catch (error) {
      setHealth(null);
      setHealthError(error.response?.data?.error || error.message || 'Unable to reach API');
    } finally {
      setIsLoadingHealth(false);
    }
  }, []);

  useEffect(() => {
    loadHealthStatus();
  }, [loadHealthStatus]);

  const isSystemOnline = health?.status === 'ok';
  const isDatabaseConnected = health?.database === 'connected';

  const statusBadgeText = isLoadingHealth
    ? 'Checking System Status...'
    : isSystemOnline && isDatabaseConnected
      ? 'System Online / Database Connected'
      : isSystemOnline
        ? 'System Online / Database Disconnected'
        : 'System Offline / API Unreachable';

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <header className="border-b border-white/15 bg-neutral-950 px-6 py-4">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center border border-white bg-white text-black">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight">Vigil</h1>
              <p className="text-[11px] uppercase tracking-widest text-neutral-400">
                Webhook Ingest &amp; Dead-Letter Replay Console
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 border border-white/20 bg-black px-3 py-1.5 font-mono text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  isLoadingHealth
                    ? 'bg-neutral-500 animate-pulse'
                    : isSystemOnline && isDatabaseConnected
                      ? 'bg-white'
                      : 'border border-white bg-black'
                }`}
              />
              <span>{statusBadgeText}</span>
            </div>

            <div className="flex items-center gap-2 border border-white/15 px-3 py-1.5 text-xs">
              <UserIcon className="h-3.5 w-3.5 text-neutral-400" />
              <span className="font-medium">{user.name}</span>
              <span className="font-mono text-neutral-400">({user.email})</span>
            </div>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 border border-white/25 px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-white transition hover:bg-white hover:text-black"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <section className="border border-white/20 bg-neutral-950 p-6">
          <div className="flex items-center justify-between border-b border-white/15 pb-4">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider">
                Session &amp; System Diagnostics
              </h2>
              <p className="mt-1 text-xs text-neutral-400">
                Authenticated via HTTP-only JWT cookie. Webhook endpoints and dead-letter replay arrive in Step 3.
              </p>
            </div>

            <button
              type="button"
              onClick={loadHealthStatus}
              disabled={isLoadingHealth}
              className="inline-flex items-center gap-2 border border-white/25 px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-white transition hover:bg-white hover:text-black disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoadingHealth ? 'animate-spin' : ''}`} />
              Refresh Health
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="border border-white/15 bg-black p-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-neutral-400">
                <UserIcon className="h-4 w-4 text-white" />
                Operator
              </div>
              <p className="mt-2 font-mono text-sm">{user.name}</p>
              <p className="mt-1 font-mono text-xs text-neutral-400">{user.email}</p>
            </div>

            <div className="border border-white/15 bg-black p-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-neutral-400">
                <Activity className="h-4 w-4 text-white" />
                API Server
              </div>
              <p className="mt-2 font-mono text-sm">
                {isLoadingHealth ? 'Checking...' : isSystemOnline ? 'Online (200 OK)' : 'Offline'}
              </p>
            </div>

            <div className="border border-white/15 bg-black p-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-neutral-400">
                <Database className="h-4 w-4 text-white" />
                MongoDB
              </div>
              <p className="mt-2 font-mono text-sm">
                {isLoadingHealth
                  ? 'Checking...'
                  : isDatabaseConnected
                    ? 'Connected'
                    : 'Disconnected'}
              </p>
            </div>
          </div>

          {healthError && (
            <div className="mt-4 border border-white/30 bg-black p-3 font-mono text-xs text-neutral-300">
              Connection error: {healthError}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function VigilRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center font-mono text-xs uppercase tracking-widest text-neutral-400">
        Verifying session...
      </main>
    );
  }

  return user ? <AuthenticatedShell /> : <LoginPage />;
}

export function App() {
  return (
    <AuthProvider>
      <VigilRouter />
    </AuthProvider>
  );
}

export default App;
