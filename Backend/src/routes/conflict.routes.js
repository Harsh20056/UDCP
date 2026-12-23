const router = require('express').Router();
const conflictController = require('../controllers/conflict.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

router.get('/', authenticate, authorize('conflict:view'), conflictController.list);
router.get('/:id', authenticate, authorize('conflict:view'), conflictController.getById);
router.post('/:id/resolve', authenticate, authorize('conflict:resolve'), conflictController.resolve);

module.exports = router;
