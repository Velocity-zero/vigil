import { useCallback, useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import VigilLogo from './components/VigilLogo';
import { AuthProvider, useAuth } from './context/AuthContext';
import DashboardPage from './pages/DashboardPage';
import EndpointsPage from './pages/EndpointsPage';
import LoginPage from './pages/LoginPage';
import SandboxPage from './pages/SandboxPage';
import { fetchHealthStatus } from './services/apiClient';

function AuthenticatedShell() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [health, setHealth] = useState(null);
  const [isLoadingHealth, setIsLoadingHealth] = useState(true);

  const loadHealthStatus = useCallback(async () => {
    try {
      const data = await fetchHealthStatus();
      setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      setIsLoadingHealth(false);
    }
  }, []);

  useEffect(() => {
    loadHealthStatus();
    const intervalId = setInterval(loadHealthStatus, 30000);
    return () => clearInterval(intervalId);
  }, [loadHealthStatus]);

  return (
    <div className="relative min-h-screen bg-[#050505] text-white flex flex-col">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,rgba(255,255,255,0.06),transparent)]"
      />

      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        user={user}
        onLogout={logout}
        health={health}
        isLoadingHealth={isLoadingHealth}
      />

      <main className="relative mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {activeTab === 'overview' && <DashboardPage onNavigateTab={setActiveTab} />}
        {activeTab === 'endpoints' && <EndpointsPage />}
        {activeTab === 'sandbox' && <SandboxPage />}
      </main>
    </div>
  );
}

function VigilRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <main className="min-h-screen bg-[#050505] text-white flex flex-col items-center justify-center gap-4">
        <VigilLogo className="h-10 w-10 animate-pulse" />
        <p className="text-xs font-medium tracking-wide text-zinc-500">Verifying session…</p>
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
