import { Activity, FlaskConical, LogOut, Shield, User as UserIcon, Webhook } from 'lucide-react';

const NAVIGATION_TABS = [
  { id: 'overview', label: 'Overview & Events', Icon: Activity },
  { id: 'endpoints', label: 'Endpoints', Icon: Webhook },
  { id: 'sandbox', label: 'Live Sandbox', Icon: FlaskConical, isFeatured: true },
];

export function Navbar({ activeTab, onTabChange, user, onLogout, health, isLoadingHealth }) {
  const isSystemOnline = health?.status === 'ok';
  const isDatabaseConnected = health?.database === 'connected';

  const healthLabel = isLoadingHealth
    ? 'Checking Status...'
    : isSystemOnline && isDatabaseConnected
      ? 'System Online / DB Connected'
      : isSystemOnline
        ? 'System Online / DB Disconnected'
        : 'System Offline';

  return (
    <header className="border-b border-white/15 bg-neutral-950">
      <div className="mx-auto max-w-6xl px-6 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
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
              <span>{healthLabel}</span>
            </div>

            <div className="flex items-center gap-2 border border-white/15 bg-black px-3 py-1.5 text-xs">
              <UserIcon className="h-3.5 w-3.5 text-neutral-400" />
              <span className="font-medium">{user.name}</span>
              <span className="hidden font-mono text-neutral-400 sm:inline">({user.email})</span>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 border border-white/25 px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-white transition hover:bg-white hover:text-black"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
          {NAVIGATION_TABS.map(({ id, label, Icon, isFeatured }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium uppercase tracking-wider transition ${
                  isActive
                    ? 'border-white text-white'
                    : 'border-transparent text-neutral-400 hover:border-white/30 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
                {isFeatured && (
                  <span
                    className={`border px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                      isActive
                        ? 'border-white bg-white text-black'
                        : 'border-white/30 bg-black text-neutral-300'
                    }`}
                  >
                    DEMO
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
