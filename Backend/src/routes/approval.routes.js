const router = require('express').Router();
const approvalController = require('../controllers/approval.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const loadProject = require('../middlewares/loadProject');
const validate = require('../middlewares/validate');
const validId = require('../middlewares/validId');
const { listApprovalsSchema } = require('../validators/query.validator');
const { approveSchema, rejectSchema } = require('../validators/approval.validator');

router.param('projectId', validId);

router.get('/', authenticate, authorize('approval:view'), validate(listApprovalsSchema, 'query'), approvalController.list);
router.post('/:projectId/approve', authenticate, authorize('approval:approve'), validate(approveSchema), approvalController.approve);
router.post('/:projectId/reject', authenticate, authorize('approval:reject'), validate(rejectSchema), approvalController.reject);
router.get('/:projectId/history', authenticate, authorize('project:view'), loadProject, approvalController.getHistory);

module.exports = router;
