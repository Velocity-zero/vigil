import { useState } from 'react';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { ArrowRight, Shield, Terminal } from 'lucide-react';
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
    <main className="min-h-screen bg-black text-white flex flex-col items-center justify-center px-6 py-12">
      <section className="w-full max-w-md border border-white/20 bg-neutral-950 p-8">
        <div className="flex items-center gap-3 border-b border-white/15 pb-6">
          <div className="flex h-11 w-11 items-center justify-center border border-white bg-white text-black">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Vigil</h1>
            <p className="text-xs text-neutral-400">
              Webhook Ingest &amp; Dead-Letter Replay Console
            </p>
          </div>
        </div>

        <div className="mt-8 space-y-4">
          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={isSubmitting}
            className="w-full flex items-center justify-between border border-white bg-white px-4 py-3 text-sm font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
          >
            <span className="flex items-center gap-2.5">
              <Terminal className="h-4 w-4" />
              Continue as Demo Developer
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-3 py-1">
            <div className="h-px flex-1 bg-white/15" />
            <span className="text-[11px] uppercase tracking-widest text-neutral-500">or</span>
            <div className="h-px flex-1 bg-white/15" />
          </div>

          {googleClientId ? (
            <div className="flex justify-center border border-white/20 bg-black p-3">
              <GoogleOAuthProvider clientId={googleClientId}>
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => {}}
                  theme="filled_black"
                  shape="rectangular"
                  size="large"
                  width="320"
                />
              </GoogleOAuthProvider>
            </div>
          ) : (
            <button
              type="button"
              disabled
              title="Set VITE_GOOGLE_CLIENT_ID to enable Google Sign-In"
              className="w-full border border-white/15 bg-black px-4 py-3 text-xs uppercase tracking-wider text-neutral-500 cursor-not-allowed"
            >
              Sign in with Google (VITE_GOOGLE_CLIENT_ID not set)
            </button>
          )}

          {authError && (
            <div className="border border-white/30 bg-black p-3 font-mono text-xs text-neutral-200">
              {authError}
            </div>
          )}
        </div>

        <p className="mt-6 border-t border-white/15 pt-4 font-mono text-[11px] text-neutral-500">
          HTTP-only JWT cookie session • MongoDB Atlas backed
        </p>
      </section>
    </main>
  );
}

export default LoginPage;
