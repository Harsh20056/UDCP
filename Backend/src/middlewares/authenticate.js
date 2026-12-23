const { readSessionToken } = require('../utils/tokenUtils');
const { readLogin, isLoggedOut, isCurrent } = require('../services/session.service');
const { User } = require('../models');

/**
 * Verifies the login token from the session cookie and attaches req.user.
 */
async function authenticate(req, res, next) {
  if (!readSessionToken(req.headers)) {
    return res.status(401).json({ success: false, error: { message: 'Unauthorized', code: 'NO_TOKEN' } });
  }

  const login = readLogin(req.headers);
  if (!login) {
    return res.status(401).json({ success: false, error: { message: 'Invalid or expired token', code: 'INVALID_TOKEN' } });
  }

  try {
    const [user, loggedOut] = await Promise.all([
      User.findByPk(login.userId, { attributes: { exclude: ['password_hash'] } }),
      isLoggedOut(login),
    ]);

    if (loggedOut) {
      return res.status(401).json({ success: false, error: { message: 'You have logged out', code: 'LOGGED_OUT' } });
    }

    if (!user) {
      return res.status(401).json({ success: false, error: { message: 'User not found', code: 'USER_NOT_FOUND' } });
    }

    if (!isCurrent(login, user)) {
      return res.status(401).json({ success: false, error: { message: 'Your account changed. Please log in again.', code: 'LOGGED_OUT' } });
    }

    if (user.status !== 'ACTIVE') {
      return res.status(403).json({ success: false, error: { message: 'Account not active', code: 'ACCOUNT_INACTIVE' } });
    }

    req.user = user.toJSON();
    next();
  } catch (err) {
    // The token is fine but the user could not be loaded. Not a 401: that would log people out.
    console.error('Could not load the logged-in user:', err.message);
    return res.status(503).json({ success: false, error: { message: 'The service is temporarily unavailable. Please try again.', code: 'UNAVAILABLE' } });
  }
}

module.exports = authenticate;
