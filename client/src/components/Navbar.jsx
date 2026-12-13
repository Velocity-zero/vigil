import { LogOut } from 'lucide-react';
import VigilLogo from './VigilLogo';

const NAVIGATION_TABS = [
  { id: 'overview', label: 'Overview & Events' },
  { id: 'endpoints', label: 'Endpoints' },
  { id: 'sandbox', label: 'Live Sandbox', isFeatured: true },
];

export function Navbar({ activeTab, onTabChange, user, onLogout, health, isLoadingHealth }) {
  const isSystemOnline = health?.status === 'ok';
  const isDatabaseConnected = health?.database === 'connected';

  const healthLabel = isLoadingHealth
    ? 'Checking Status…'
    : isSystemOnline && isDatabaseConnected
      ? 'System Online / DB Connected'
      : isSystemOnline
        ? 'System Online / DB Disconnected'
        : 'System Offline';

  const healthDotClass = isLoadingHealth
    ? 'bg-zinc-400 animate-pulse'
    : isSystemOnline && isDatabaseConnected
      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]'
      : isSystemOnline
        ? 'bg-amber-400'
        : 'bg-rose-400';

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-black/70 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-2.5">
          {/* Left: Brand */}
          <button
            type="button"
            onClick={() => onTabChange('overview')}
            className="flex items-center gap-2.5 rounded-lg py-0.5 text-left transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
          >
            <VigilLogo className="h-6 w-6 shrink-0 text-white" />
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-white">Vigil</span>
          </button>

          {/* Center: Apple-style segmented pill switcher */}
          <nav
            aria-label="Primary navigation"
            className="order-3 flex w-full items-center justify-center sm:order-2 sm:w-auto"
          >
            <div className="inline-flex items-center gap-0.5 rounded-full border border-white/[0.08] bg-white/[0.04] p-1">
              {NAVIGATION_TABS.map(({ id, label, isFeatured }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onTabChange(id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      isActive
                        ? 'bg-white text-black shadow-[0_1px_4px_rgba(0,0,0,0.45)]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <span>{label}</span>
                    {isFeatured && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isActive ? 'bg-black' : 'bg-white/60'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Right: Health + User + Logout */}
          <div className="order-2 flex items-center gap-2 sm:order-3">
            <div
              title={healthLabel}
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs text-zinc-300"
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${healthDotClass}`} />
              <span className="hidden lg:inline">{healthLabel}</span>
              <span className="sr-only lg:hidden">{healthLabel}</span>
            </div>

            <div className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs md:inline-flex">
              <span className="font-medium text-white">{user.name}</span>
              <span className="hidden font-mono text-[11px] text-zinc-500 xl:inline">
                {user.email}
              </span>
            </div>

            <button
              type="button"
              onClick={onLogout}
              title="Logout"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
