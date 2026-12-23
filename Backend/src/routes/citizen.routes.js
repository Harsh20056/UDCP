const router = require('express').Router();
const citizenController = require('../controllers/citizen.controller');
const { feedbackLimiter } = require('../middlewares/rateLimiters');
const validate = require('../middlewares/validate');
const validId = require('../middlewares/validId');
const { feedbackSchema } = require('../validators/citizen.validator');
const { publicProjectsSchema } = require('../validators/query.validator');

router.param('id', validId);

// Public routes — no auth required
router.get('/stats', citizenController.getPublicStats);
router.get('/projects', validate(publicProjectsSchema, 'query'), citizenController.getPublicProjects);
router.get('/projects/:id', citizenController.getPublicProjectById);
router.post('/feedback', feedbackLimiter, validate(feedbackSchema), citizenController.submitFeedback);

module.exports = router;
