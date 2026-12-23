const router = require('express').Router();
const auditController = require('../controllers/audit.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const { listAuditLogsSchema } = require('../validators/query.validator');

router.get('/', authenticate, authorize('audit:view'), validate(listAuditLogsSchema, 'query'), auditController.list);

module.exports = router;
