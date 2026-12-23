const router = require('express').Router();
const notificationController = require('../controllers/notification.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const validId = require('../middlewares/validId');
const { preferencesSchema } = require('../validators/notification.validator');

router.param('id', validId);

router.get('/', authenticate, authorize('notification:view'), notificationController.list);
router.post('/read-all', authenticate, authorize('notification:view'), notificationController.markAllRead);
router.post('/:id/read', authenticate, authorize('notification:view'), notificationController.markRead);
router.get('/preferences', authenticate, authorize('notification:view'), notificationController.getPreferences);
router.put('/preferences', authenticate, authorize('notification:view'), validate(preferencesSchema), notificationController.updatePreferences);

module.exports = router;
