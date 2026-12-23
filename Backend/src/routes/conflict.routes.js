const router = require('express').Router();
const conflictController = require('../controllers/conflict.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const validId = require('../middlewares/validId');
const { listConflictsSchema } = require('../validators/query.validator');

router.param('id', validId);

router.get('/', authenticate, authorize('conflict:view'), validate(listConflictsSchema, 'query'), conflictController.list);
router.get('/:id', authenticate, authorize('conflict:view'), conflictController.getById);
router.post('/:id/acknowledge', authenticate, authorize('conflict:acknowledge'), conflictController.acknowledge);
router.post('/:id/resolve', authenticate, authorize('conflict:resolve'), conflictController.resolve);

module.exports = router;
