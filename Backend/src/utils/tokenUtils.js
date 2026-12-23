const { randomUUID } = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

const ALGORITHM = 'HS256';
const EXPIRES_IN_SECONDS = 8 * 3600; // same as the session length in the website's AuthContext

// The login token travels in a cookie that scripts on the page cannot read and that
// browsers do not send with requests coming from other websites.
const SESSION_COOKIE = 'udcp_session';
const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/',
};

function signToken(user) {
  return jwt.sign({ userId: user.id, version: user.token_version }, env.JWT_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: EXPIRES_IN_SECONDS,
    jwtid: randomUUID(), // lets one login be ended without touching the others
  });
}

function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] });
}

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: EXPIRES_IN_SECONDS * 1000 });
}

function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
}

/** Reads the login token from a request's Cookie header. Works for Express and Socket.io. */
function readSessionToken(headers) {
  const pair = (headers.cookie || '').split(';').map(c => c.trim()).find(c => c.startsWith(`${SESSION_COOKIE}=`));
  return pair ? pair.slice(SESSION_COOKIE.length + 1) : null;
}

module.exports = { signToken, verifyToken, setSessionCookie, clearSessionCookie, readSessionToken };
