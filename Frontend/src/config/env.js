// Reads VITE_ environment variables and exposes them in a single place.
// Change VITE_USE_MOCK to false in .env to hit the real backend.

export const ENV = {
  USE_MOCK: import.meta.env.VITE_USE_MOCK !== 'false', // default true
  // The live website calls its own address and vercel.json forwards /api to the backend, so the
  // login cookie belongs to the website itself. Browsers often block cookies from other domains.
  API_BASE_URL: import.meta.env.PROD
    ? '/api'
    : import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  MAP_TILE_URL: import.meta.env.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  IS_DEV: import.meta.env.DEV,
};
