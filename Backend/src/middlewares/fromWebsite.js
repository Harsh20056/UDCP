const { createHash, timingSafeEqual } = require('crypto');
const env = require('../config/env');

const digest = (value) => createHash('sha256').update(value).digest();
const expected = env.PROXY_KEY && digest(env.PROXY_KEY);

/**
 * The website adds a secret key to every request it forwards (Frontend/vercel.mjs). Anyone calling
 * the server directly doesn't have it, and could otherwise fake their address to avoid the limits.
 * Without a PROXY_KEY, as in development, every request is accepted.
 */
function cameFromWebsite(req) {
  if (!expected) return true;
  const key = req.headers['x-proxy-key'];
  return typeof key === 'string' && timingSafeEqual(digest(key), expected);
}

function fromWebsite(req, res, next) {
  if (cameFromWebsite(req)) return next();
  return res.status(403).json({ success: false, message: 'Please use the website.', error: { message: 'Please use the website.', code: 'NOT_FROM_WEBSITE' } });
}

module.exports = { fromWebsite, cameFromWebsite };
