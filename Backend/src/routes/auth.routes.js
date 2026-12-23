const router = require('express').Router();
const authController = require('../controllers/auth.controller');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { loginIpLimiter, loginAccountLimiter, registerLimiter } = require('../middlewares/rateLimiters');
const { registerSchema, loginSchema } = require('../validators/auth.validator');

router.post('/login', validate(loginSchema), loginIpLimiter, loginAccountLimiter, authController.login);
router.post('/register', validate(registerSchema), registerLimiter, authController.register);
router.get('/me', authenticate, authController.getMe);

module.exports = router;
