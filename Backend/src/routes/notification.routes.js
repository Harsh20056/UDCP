const router = require('express').Router();
const notificationController = require('../controllers/notification.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

router.get('/', authenticate, authorize('notification:view'), notificationController.list);
router.post('/:id/read', authenticate, authorize('notification:view'), notificationController.markRead);
router.get('/preferences', authenticate, authorize('notification:view'), notificationController.getPreferences);
router.put('/preferences', authenticate, authorize('notification:view'), notificationController.updatePreferences);

module.exports = router;
