import axios from 'axios';

const apiBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 10000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Fetches server and database health status from GET /api/health.
 */
export async function fetchHealthStatus() {
  const response = await apiClient.get('/api/health');
  return response.data;
}

/**
 * Fetches the currently authenticated user from GET /api/auth/me.
 */
export async function fetchCurrentUser() {
  const response = await apiClient.get('/api/auth/me');
  return response.data.user;
}

/**
 * Authenticates with a Google ID token credential via POST /api/auth/google.
 */
export async function loginWithGoogleToken(credential) {
  const response = await apiClient.post('/api/auth/google', { credential });
  return response.data.user;
}

/**
 * Authenticates as the 1-click Demo Developer account via POST /api/auth/demo.
 */
export async function loginAsDemoUser() {
  const response = await apiClient.post('/api/auth/demo');
  return response.data.user;
}

/**
 * Logs out the current user and clears the HTTP-only auth cookie.
 */
export async function logoutUser() {
  await apiClient.post('/api/auth/logout');
}
