import { useCallback, useEffect, useState } from 'react';
import Navbar from './components/Navbar';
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
    <div className="min-h-screen bg-black text-white flex flex-col">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        user={user}
        onLogout={logout}
        health={health}
        isLoadingHealth={isLoadingHealth}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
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
