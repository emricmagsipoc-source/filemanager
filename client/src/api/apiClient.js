const API_BASE_URL = process.env.REACT_APP_API_URL || '/api';
export const AUTH_TOKEN_KEY = 'docucore_access_token';

export function getAccessToken() {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveAccessToken(token) {
  if (!token) return;
  window.localStorage.setItem(AUTH_TOKEN_KEY, token);
}

export function clearAccessToken() {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Storage can be disabled in private browsing contexts.
  }
}

export async function apiRequest(endpoint, { method = 'GET', body = null, authRequired = true } = {}) {
  const headers = {};

  if (body !== null) headers['Content-Type'] = 'application/json';

  if (authRequired) {
    const token = getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || `API request failed (${response.status})`);
  }

  return payload;
}
