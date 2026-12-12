import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Computes a lowercase hex HMAC-SHA256 digest in the browser using Web Crypto API.
 */
export async function computeHmacSha256Hex(secret, rawBody) {
  if (!window.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser context');
  }
  const encoder = new TextEncoder();
  const key = await window.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signatureBuffer = await window.crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(rawBody)
  );

  return Array.from(new Uint8Array(signatureBuffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

// --- Health & Auth ---

export async function fetchHealthStatus() {
  const response = await apiClient.get('/api/health');
  return response.data;
}

export async function fetchCurrentUser() {
  const response = await apiClient.get('/api/auth/me');
  return response.data.user;
}

export async function loginWithGoogleToken(credential) {
  const response = await apiClient.post('/api/auth/google', { credential });
  return response.data.user;
}

export async function loginAsDemoUser() {
  const response = await apiClient.post('/api/auth/demo');
  return response.data.user;
}

export async function logoutUser() {
  await apiClient.post('/api/auth/logout');
}

// --- Endpoints ---

export async function fetchEndpoints() {
  const response = await apiClient.get('/api/endpoints');
  return response.data.endpoints;
}

export async function createEndpoint(payload) {
  const response = await apiClient.post('/api/endpoints', payload);
  return response.data.endpoint;
}

export async function updateEndpoint(id, payload) {
  const response = await apiClient.patch(`/api/endpoints/${id}`, payload);
  return response.data.endpoint;
}

export async function deleteEndpoint(id) {
  const response = await apiClient.delete(`/api/endpoints/${id}`);
  return response.data;
}

// --- Events & Replay ---

export async function fetchEventStats() {
  const response = await apiClient.get('/api/events/stats');
  return response.data;
}

export async function fetchEvents(params = {}) {
  const response = await apiClient.get('/api/events', { params });
  return response.data;
}

export async function fetchEventDetails(id) {
  const response = await apiClient.get(`/api/events/${id}`);
  return response.data;
}

export async function replayEvent(id) {
  const response = await apiClient.post(`/api/events/${id}/replay`);
  return response.data;
}

// --- Fault Simulator & Ingest ---

export async function fetchSimulatorState() {
  const response = await apiClient.get('/api/simulator/state');
  return response.data;
}

export async function updateSimulatorMode(payload) {
  const response = await apiClient.patch('/api/simulator/mode', payload);
  return response.data;
}

export async function ingestWebhook(slug, rawJsonBody, signatureHeader = '') {
  const headers = {
    'Content-Type': 'application/json',
  };

  if (signatureHeader) {
    headers['x-webhook-signature'] = signatureHeader;
  }

  const response = await apiClient.post(`/ingest/${slug}`, rawJsonBody, { headers });
  return response.data;
}
