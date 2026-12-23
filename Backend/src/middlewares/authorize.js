const { can } = require('../utils/permissions');

/**
 * RBAC authorization middleware — checks the permission matrix.
 * Usage: router.post('/projects', authenticate, authorize('project:create'), controller);
 * Given several actions, any one of them is enough.
 */
function authorize(...actions) {
  return (req, res, next) => {
    const context = { department: req.body?.department, project: req.project };
    if (!actions.some(action => can(req.user, action, context))) {
      return res.status(403).json({ success: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } });
    }
    next();
  };
}

module.exports = authorize;
