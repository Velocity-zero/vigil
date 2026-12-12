import axios from 'axios';

const apiBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 10000,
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
