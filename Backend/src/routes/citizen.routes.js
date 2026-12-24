const router = require('express').Router();
const citizenController = require('../controllers/citizen.controller');
const feedbackController = require('../controllers/feedback.controller');
const { feedbackLimiter, publicReadLimiter } = require('../middlewares/rateLimiters');
const { feedbackTotal } = require('../middlewares/dailyTotal');
const validate = require('../middlewares/validate');
const validId = require('../middlewares/validId');
const { feedbackSchema } = require('../validators/citizen.validator');
const { publicProjectsSchema } = require('../validators/query.validator');

router.param('id', validId);

// Public routes — no auth required
router.get('/stats', publicReadLimiter, citizenController.getPublicStats);
router.get('/projects', publicReadLimiter, validate(publicProjectsSchema, 'query'), citizenController.getPublicProjects);
router.get('/projects/:id', publicReadLimiter, citizenController.getPublicProjectById);
router.post('/feedback', feedbackLimiter, validate(feedbackSchema), feedbackTotal, feedbackController.submit);

module.exports = router;
