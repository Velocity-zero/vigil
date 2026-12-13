import { useState } from 'react';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { ArrowRight, Terminal } from 'lucide-react';
import VigilLogo from '../components/VigilLogo';
import { useAuth } from '../context/AuthContext';

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || '';

const CAPABILITY_PILLS = ['202 Async Ingest', 'Exponential Backoff', 'HMAC-SHA256'];

export function LoginPage() {
  const { loginWithGoogle, loginAsDemo, authError } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleDemoLogin() {
    setIsSubmitting(true);
    try {
      await loginAsDemo();
    } catch {
      // AuthContext stores authError for display
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSuccess(credentialResponse) {
    if (!credentialResponse?.credential) {
      return;
    }
    setIsSubmitting(true);
    try {
      await loginWithGoogle(credentialResponse.credential);
    } catch {
      // AuthContext stores authError for display
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050505] text-white flex flex-col items-center justify-center px-6 py-12">
      {/* Subtle monochrome top spotlight + faded dot-grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_50%_0%,rgba(255,255,255,0.085),transparent_70%)]"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 vigil-dot-grid" />
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 480"
        fill="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 w-full opacity-[0.045]"
      >
        <path
          d="M-60 410C220 260 480 390 740 270C1000 150 1210 290 1500 140"
          stroke="white"
          strokeWidth="1.2"
        />
        <path
          d="M-60 450C250 310 510 420 770 310C1030 200 1230 330 1500 190"
          stroke="white"
          strokeWidth="1"
        />
      </svg>

      <section className="relative w-full max-w-[420px] vigil-glass rounded-2xl p-8">
        <div className="flex flex-col items-center text-center">
          <VigilLogo className="h-12 w-12" />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white">Vigil</h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Webhook Ingest &amp; Dead-Letter Replay Console
          </p>
        </div>

        <div className="mt-8 space-y-4">
          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={isSubmitting}
            className="group w-full flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm font-medium text-black shadow-[0_1px_2px_rgba(0,0,0,0.4)] transition hover:bg-zinc-200 active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="flex items-center gap-2.5">
              <Terminal className="h-4 w-4 text-zinc-800" />
              Continue as Demo Developer
            </span>
            <ArrowRight className="h-4 w-4 text-zinc-700 transition-transform group-hover:translate-x-0.5" />
          </button>

          <div className="flex items-center gap-3 py-1">
            <div className="h-px flex-1 bg-white/[0.08]" />
            <span className="text-xs text-zinc-500">or</span>
            <div className="h-px flex-1 bg-white/[0.08]" />
          </div>

          {googleClientId ? (
            <div className="flex justify-center">
              <GoogleOAuthProvider clientId={googleClientId}>
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => {}}
                  theme="filled_black"
                  shape="rectangular"
                  size="large"
                  width="356"
                />
              </GoogleOAuthProvider>
            </div>
          ) : (
            <button
              type="button"
              disabled
              title="Set VITE_GOOGLE_CLIENT_ID to enable Google Sign-In"
              className="w-full rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-xs font-medium text-zinc-500 cursor-not-allowed"
            >
              Sign in with Google (VITE_GOOGLE_CLIENT_ID not set)
            </button>
          )}

          {authError && (
            <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 font-mono text-xs text-rose-200">
              {authError}
            </div>
          )}
        </div>

        <div className="mt-8 border-t border-white/[0.07] pt-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {CAPABILITY_PILLS.map((label) => (
              <span
                key={label}
                className="rounded-full border border-white/[0.07] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[11px] text-zinc-400"
              >
                {label}
              </span>
            ))}
          </div>

          <p className="text-center text-[11px] text-zinc-500">
            HTTP-only JWT session · MongoDB Atlas
          </p>
        </div>
      </section>
    </main>
  );
}

export default LoginPage;
