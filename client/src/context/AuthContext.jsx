import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  fetchCurrentUser,
  loginAsDemoUser,
  loginWithGoogleToken,
  logoutUser,
} from '../services/apiClient';

const AuthContext = createContext(null);

function extractAuthErrorMessage(error, fallbackMessage) {
  if (error.response?.data?.error) {
    return error.response.data.error;
  }
  if (typeof error.response?.data === 'string' && error.response.data.trim()) {
    return error.response.data;
  }
  return fallbackMessage;
}

/**
 * Provides authentication state and actions across the Vigil application.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadSession() {
      try {
        const currentUser = await fetchCurrentUser();
        if (isMounted) {
          setUser(currentUser);
        }
      } catch {
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const loginWithGoogle = useCallback(async (credential) => {
    setAuthError('');
    try {
      const authenticatedUser = await loginWithGoogleToken(credential);
      setUser(authenticatedUser);
      return authenticatedUser;
    } catch (error) {
      setAuthError(extractAuthErrorMessage(error, 'Google sign-in failed'));
      throw error;
    }
  }, []);

  const loginAsDemo = useCallback(async () => {
    setAuthError('');
    try {
      const demoUser = await loginAsDemoUser();
      setUser(demoUser);
      return demoUser;
    } catch (error) {
      setAuthError(extractAuthErrorMessage(error, 'Demo sign-in failed'));
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError('');
    try {
      await logoutUser();
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        loginWithGoogle,
        loginAsDemo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Returns the current authentication context.
 */
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}
