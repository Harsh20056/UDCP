const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { isDemoAccount } = require('../config/demoAccounts');

const MINUTE = 60 * 1000;

// Counts are kept in memory: they reset on restart and are not shared between servers.
function limiter(limit, windowMs, options = {}) {
  return rateLimit({
    limit,
    windowMs,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => {
      const minutes = Math.max(1, Math.ceil((req.rateLimit.resetTime - Date.now()) / MINUTE));
      res.status(429).json({
        message: `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
      });
    },
    ...options,
  });
}

// Only wrong passwords (401) count towards the login limits
const failedLoginsOnly = {
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode !== 401,
};

const loginIpLimiter = limiter(50, 15 * MINUTE, failedLoginsOnly);

// Keyed by address and email, so one visitor cannot lock an account for everyone.
// Must run after validate(loginSchema), which guarantees email is a string.
const loginAccountLimiter = limiter(10, 15 * MINUTE, {
  ...failedLoginsOnly,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${req.body.email.toLowerCase()}`,
});

// Someone calling the server directly can fake their address and so avoid the two limits above.
// This one counts all wrong passwords for an account. The demo accounts are left out: their
// passwords are public, and nobody should be able to lock them for the other visitors.
const loginTotalLimiter = limiter(100, 15 * MINUTE, {
  ...failedLoginsOnly,
  keyGenerator: (req) => req.body.email.toLowerCase(),
  skip: (req) => isDemoAccount({ email: req.body.email.toLowerCase() }),
});

const registerLimiter = limiter(10, 60 * MINUTE);
const feedbackLimiter = limiter(10, 60 * MINUTE);
// Reading the public pages: far above normal use, only there to stop floods
const publicReadLimiter = limiter(300, MINUTE);
// Creating, editing and deleting projects, per person. Must run after authenticate.
const projectChangeLimiter = limiter(60, MINUTE, { keyGenerator: (req) => req.user.id });

// Wrong guesses of the current password, per person. Must run after authenticate.
const passwordChangeLimiter = limiter(10, 15 * MINUTE, {
  skipSuccessfulRequests: true,
  keyGenerator: (req) => req.user.id,
});

module.exports = {
  passwordChangeLimiter,
  loginIpLimiter,
  loginAccountLimiter,
  loginTotalLimiter,
  registerLimiter,
  feedbackLimiter,
  publicReadLimiter,
  projectChangeLimiter,
};
