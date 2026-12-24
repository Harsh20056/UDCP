require('dotenv').config();

const EXAMPLE_SECRETS = [
  'fallback-secret',
  'your-super-secret-jwt-key-min-32-characters',
  'your_jwt_secret_key',
  '<generate-strong-secret>',
];

// Login tokens are only as safe as this secret, so never fall back to a known one
function readJwtSecret() {
  const secret = (process.env.JWT_SECRET || '').trim();
  const howTo = 'Make one with:\n  node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"\nand set it as JWT_SECRET (locally in Backend/.env).';

  if (!secret || EXAMPLE_SECRETS.includes(secret)) {
    console.error(`❌ JWT_SECRET is missing or still the example value. ${howTo}`);
    process.exit(1);
  }
  if (secret.length < 32) {
    const message = `JWT_SECRET is shorter than 32 characters. ${howTo}`;
    if (process.env.NODE_ENV === 'production') {
      console.error(`❌ ${message}`);
      process.exit(1);
    }
    console.warn(`⚠️ ${message}`);
  }
  return secret;
}

// The live server only answers requests that the website forwarded, which carry this key
function readProxyKey() {
  const key = (process.env.PROXY_KEY || '').trim();
  if (key ? key.length < 32 : process.env.NODE_ENV === 'production') {
    console.error('❌ PROXY_KEY is missing or shorter than 32 characters. Set the same key here and in Vercel. Make one with:\n  node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
    process.exit(1);
  }
  return key;
}

const env = {
  PORT: parseInt(process.env.PORT, 10) || 5000,
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: readJwtSecret(),
  PROXY_KEY: readProxyKey(),
  // Compared with the browser's Origin header, which never ends in a slash
  CLIENT_URL: (process.env.CLIENT_URL || 'http://localhost:5173').trim().replace(/\/+$/, ''),
  NODE_ENV: process.env.NODE_ENV || 'development',
};

module.exports = env;
