const router = require('express').Router();
const citizenController = require('../controllers/citizen.controller');
const { feedbackLimiter } = require('../middlewares/rateLimiters');

// Public routes — no auth required
router.get('/stats', citizenController.getPublicStats);
router.get('/projects', citizenController.getPublicProjects);
router.get('/projects/:id', citizenController.getPublicProjectById);
router.post('/feedback', feedbackLimiter, citizenController.submitFeedback);

module.exports = router;
