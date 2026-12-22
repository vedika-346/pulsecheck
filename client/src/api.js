/**
 * All calls to the backend live here, so components never build URLs themselves.
 * Every function throws an ApiError with the server's message and field errors
 * when the response is not OK, so forms can show them next to each input.
 */
const BASE = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details || {};
  }
}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the backend running?', 0);
  }

  if (res.status === 204) return null;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(body?.error || `Request failed (${res.status})`, res.status, body?.details);
  }
  return body;
}

export const api = {
  listMonitors: () => request('/monitors'),
  getSummary: () => request('/monitors/summary'),
  getMonitor: (id) => request(`/monitors/${id}`),
  createMonitor: (data) => request('/monitors', { method: 'POST', body: JSON.stringify(data) }),
  updateMonitor: (id, data) => request(`/monitors/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteMonitor: (id) => request(`/monitors/${id}`, { method: 'DELETE' }),
  checkNow: (id) => request(`/monitors/${id}/check`, { method: 'POST' }),
};
