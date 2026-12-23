import axios from 'axios';
import { ENV } from '../config/env.js';

const axiosInstance = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 10000,
  withCredentials: true, // send the login cookie
  headers: {
    'Content-Type': 'application/json',
  },
});

// ─── Response interceptor — handle auth errors globally ───────────────────────
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    // Logged out, or an admin stopped the account
    if (error.response?.status === 401 || error.response?.data?.error?.code === 'ACCOUNT_INACTIVE') {
      // Clear session and redirect to login (only if not already on login page)
      localStorage.removeItem('udcp_session');
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        window.location.href = '/login?expired=1';
      }
    }
    return Promise.reject(error);
  },
);

export default axiosInstance;
