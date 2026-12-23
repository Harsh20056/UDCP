const env = require('../config/env');

/**
 * Browsers attach the login cookie by themselves, so another website could try to make a
 * visitor's browser send a change. Browsers name the sending site in the Origin header:
 * refuse any change that comes from a site other than ours. Tools such as curl send no Origin.
 */
function sameOrigin(req, res, next) {
  const { origin } = req.headers;
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || !origin || origin === env.CLIENT_URL) return next();
  return res.status(403).json({ success: false, error: { message: 'This request came from another website.', code: 'WRONG_ORIGIN' } });
}

module.exports = sameOrigin;
