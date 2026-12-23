const router = require('express').Router();
const authController = require('../controllers/auth.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { loginIpLimiter, loginAccountLimiter, registerLimiter, passwordResetLimiter } = require('../middlewares/rateLimiters');
const { registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema } = require('../validators/auth.validator');

router.post('/login', validate(loginSchema), loginIpLimiter, loginAccountLimiter, authController.login);
router.post('/register', validate(registerSchema), registerLimiter, authController.register);
router.post('/forgot-password', passwordResetLimiter, validate(forgotPasswordSchema), authController.forgotPassword);
router.post('/reset-password', passwordResetLimiter, validate(resetPasswordSchema), authController.resetPassword);
router.get('/me', authenticate, authController.getMe);

module.exports = router;
