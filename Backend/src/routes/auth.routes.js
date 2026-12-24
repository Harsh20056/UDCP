const router = require('express').Router();
const authController = require('../controllers/auth.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { loginIpLimiter, loginAccountLimiter, loginTotalLimiter, registerLimiter, passwordChangeLimiter } = require('../middlewares/rateLimiters');
const { registerTotal } = require('../middlewares/dailyTotal');
const { registerSchema, loginSchema, changePasswordSchema } = require('../validators/auth.validator');

router.post('/login', validate(loginSchema), loginIpLimiter, loginAccountLimiter, loginTotalLimiter, authController.login);
router.post('/register', validate(registerSchema), registerLimiter, registerTotal, authController.register);
router.post('/logout', authController.logout);
router.post('/password', authenticate, passwordChangeLimiter, validate(changePasswordSchema), authController.changePassword);

module.exports = router;
