const { verifyToken } = require('../utils/tokenUtils');
const { User } = require('../models');

/**
 * Verifies JWT from Authorization: Bearer header and attaches req.user.
 */
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: { message: 'Unauthorized', code: 'NO_TOKEN' } });
  }

  let decoded;
  try {
    decoded = verifyToken(authHeader.split(' ')[1]);
  } catch {
    return res.status(401).json({ success: false, error: { message: 'Invalid or expired token', code: 'INVALID_TOKEN' } });
  }

  try {
    const user = await User.findByPk(decoded.userId, {
      attributes: { exclude: ['password_hash'] },
    });

    if (!user) {
      return res.status(401).json({ success: false, error: { message: 'User not found', code: 'USER_NOT_FOUND' } });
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
