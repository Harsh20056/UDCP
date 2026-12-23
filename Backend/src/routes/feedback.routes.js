const router = require('express').Router();
const feedbackController = require('../controllers/feedback.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const validId = require('../middlewares/validId');
const { listFeedbackSchema } = require('../validators/query.validator');

// Citizens send feedback through /citizen/feedback. This is where staff read it.
router.param('id', validId);

router.get('/', authenticate, authorize('feedback:view'), validate(listFeedbackSchema, 'query'), feedbackController.list);
router.post('/:id/review', authenticate, authorize('feedback:view'), feedbackController.review);

module.exports = router;
