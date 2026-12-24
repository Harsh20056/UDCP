// Reads VITE_ environment variables and exposes them in a single place.
// Set VITE_USE_MOCK=true in .env to run on built-in sample data, without a backend.

export const ENV = {
  USE_MOCK: import.meta.env.VITE_USE_MOCK === 'true',
  // The live website calls its own address and vercel.json forwards /api to the backend, so the
  // login cookie belongs to the website itself. Browsers often block cookies from other domains.
  API_BASE_URL: import.meta.env.PROD
    ? '/api'
    : import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  // Google Analytics. Only on the live website, so that development is not counted.
  GA_ID: import.meta.env.PROD ? (import.meta.env.VITE_GA_ID || '').trim() : '',
};
