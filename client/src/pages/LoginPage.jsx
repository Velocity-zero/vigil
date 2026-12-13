import { useState } from 'react';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { ArrowRight, Terminal } from 'lucide-react';
import VigilLogo from '../components/VigilLogo';
import { useAuth } from '../context/AuthContext';

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || '';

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
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#050505] px-6 py-12 text-white">
      {/* Ambient monochrome top spotlight + architectural hairline grid with radial fade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_48%_at_50%_-8%,rgba(255,255,255,0.1),transparent_72%)]"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 vigil-arch-grid" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.025] blur-3xl"
      />

      <div className="relative w-full max-w-[420px]">
        {/* Flagship glassmorphic card with specular top edge highlight */}
        <section className="relative overflow-hidden rounded-[24px] border border-white/[0.09] bg-white/[0.03] shadow-[0_32px_90px_-24px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
          />

          <div className="px-8 pb-7 pt-9 sm:px-10">
            {/* Brand Lockup */}
            <div className="flex flex-col items-center text-center">
              <VigilLogo className="h-9 w-9 text-white" />
              <h1 className="mt-4 text-[26px] font-semibold leading-none tracking-[-0.03em] text-white">
                Vigil
              </h1>
              <p className="mt-2.5 max-w-[260px] text-[13px] leading-relaxed text-zinc-400">
                Webhook ingest, exponential retries &amp; dead-letter replay.
              </p>
            </div>

            {/* Auth Actions */}
            <div className="mt-8 space-y-3.5">
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={isSubmitting}
                className="group flex h-[42px] w-full items-center justify-between rounded-full bg-white px-5 text-[13px] font-medium text-black shadow-[0_1px_2px_rgba(0,0,0,0.45),0_8px_24px_-10px_rgba(255,255,255,0.4)] transition hover:bg-zinc-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="flex items-center gap-2.5">
                  <Terminal className="h-4 w-4 text-zinc-800" />
                  Continue as Demo Developer
                </span>
                <ArrowRight className="h-4 w-4 text-zinc-700 transition-transform group-hover:translate-x-0.5" />
              </button>

              <div className="flex items-center gap-3 py-1">
                <div className="h-px flex-1 bg-white/[0.08]" />
                <span className="text-[11px] font-medium text-zinc-500">or</span>
                <div className="h-px flex-1 bg-white/[0.08]" />
              </div>

              {googleClientId ? (
                <div
                  style={{ colorScheme: 'dark' }}
                  className="vigil-google-btn-wrap mx-auto flex h-[40px] w-full max-w-[340px] items-center justify-center overflow-hidden rounded-full bg-[#131314] ring-1 ring-white/[0.12] transition hover:ring-white/[0.22]"
                >
                  <GoogleOAuthProvider clientId={googleClientId}>
                    <GoogleLogin
                      onSuccess={handleGoogleSuccess}
                      onError={() => {}}
                      theme="filled_black"
                      shape="pill"
                      size="large"
                      width="340"
                    />
                  </GoogleOAuthProvider>
                </div>
              ) : (
                <button
                  type="button"
                  disabled
                  title="Set VITE_GOOGLE_CLIENT_ID to enable Google Sign-In"
                  className="flex h-[40px] w-full cursor-not-allowed items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.02] px-4 text-xs font-medium text-zinc-500"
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
          </div>

          {/* Quiet Capability Strip */}
          <div className="border-t border-white/[0.06] bg-white/[0.015] px-6 py-3.5">
            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-zinc-400">
              <span>202 Async Ingest</span>
              <span className="text-zinc-600" aria-hidden="true">
                ·
              </span>
              <span>Exponential Backoff</span>
              <span className="text-zinc-600" aria-hidden="true">
                ·
              </span>
              <span>HMAC-SHA256</span>
            </div>
          </div>
        </section>

        {/* Subtle Infrastructure Footer */}
        <p className="mt-5 text-center font-mono text-[11px] text-zinc-500">
          HTTP-only JWT · MongoDB Atlas
        </p>
      </div>
    </main>
  );
}

export default LoginPage;
