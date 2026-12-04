import axios from 'axios';

const TOKEN_KEY = 'finsight_token';

// localStorage can throw (private mode, disabled storage), so never let it crash the app.
export const tokenStore = {
  get() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set(token) { try { localStorage.setItem(TOKEN_KEY, token); } catch { /* ignore */ } },
  clear() { try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } },
};

/**
 * One configured Axios instance for the whole app.
 * VITE_API_URL is empty in development (Vite proxies /api to Express)
 * and set to the deployed backend URL in production.
 */
const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ''}/api`,
  timeout: 15000,
});

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// AuthContext registers a callback here so an expired session logs the user out everywhere.
let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const isAuthAttempt = /\/auth\/(login|register)$/.test(error.config?.url || '');
    // A 401 on login just means "wrong password": only treat it as an expired session elsewhere.
    if (error.response?.status === 401 && !isAuthAttempt && onUnauthorized) onUnauthorized();
    return Promise.reject(error);
  }
);

/**
 * Turns an Axios error into { message, fieldErrors } for forms.
 * fieldErrors comes from the backend's `details` object.
 */
export function parseApiError(error) {
  if (error.response) {
    const { message, details } = error.response.data || {};
    return { message: message || 'Something went wrong', fieldErrors: details || {} };
  }
  if (error.code === 'ECONNABORTED') return { message: 'The server took too long to respond', fieldErrors: {} };
  return { message: 'Cannot reach the server. Check your connection and try again.', fieldErrors: {} };
}

export default api;
