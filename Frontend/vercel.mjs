// Vercel's settings. Vercel runs this file on every deployment, so the server's address and the
// key can come from the project's environment variables instead of being written here.
function setting(name, isValid, hint) {
  const value = (process.env[name] || '').trim();
  if (!isValid(value)) throw new Error(`Set ${name} in Vercel's environment variables: ${hint}`);
  return value;
}

const backend = setting('BACKEND_URL', (v) => /^https:\/\/[^/\s]+\/?$/.test(v), 'the server\'s address, such as https://your-server.onrender.com').replace(/\/$/, '');
// Only checked here. Vercel fills in $PROXY_KEY below itself, so the key is never written to the build.
setting('PROXY_KEY', (v) => /^[\w-]{32,}$/.test(v), 'at least 32 letters and digits, the same as on the server');

const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https://*.tile.openstreetmap.org https://lh3.googleusercontent.com https://*.google-analytics.com https://*.googletagmanager.com",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

// Vercel can only add a header to forwarded requests through "routes", which replaces the simpler
// "headers" and "rewrites" settings. They apply from top to bottom.
export const config = {
  routes: [
    {
      src: '/(.*)',
      headers: {
        'Content-Security-Policy': contentSecurityPolicy,
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      },
      continue: true,
    },
    {
      src: '/assets/(.*)',
      headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
      continue: true,
    },
    {
      src: '/api/(.*)',
      dest: `${backend}/api/$1`,
      // Tells the server that the request came through the website (Backend/src/middlewares/fromWebsite.js)
      transforms: [{ type: 'request.headers', op: 'set', target: { key: 'x-proxy-key' }, args: '$PROXY_KEY', env: ['PROXY_KEY'] }],
    },
    // Files that exist, then the app for every other page. A missing asset stays a 404.
    { handle: 'filesystem' },
    { src: '/((?!assets/).*)', dest: '/index.html' },
  ],
};
