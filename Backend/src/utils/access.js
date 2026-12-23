const { ROLES } = require('../config/constants');
const { can } = require('./permissions');

/**
 * The department a user is limited to, or null if they may see every department.
 * Staff without a department get '' so they match nothing, rather than everything.
 */
function departmentScope(user) {
  if ([ROLES.ADMIN, ROLES.APPROVER].includes(user.role)) return null;
  return user.department || '';
}

function canSeeConflict(user, conflict) {
  const scope = departmentScope(user);
  return scope === null || (conflict.departments_involved || []).includes(scope);
}

function canSeeNotification(user, notification) {
  if (!can(user, 'notification:view')) return false;
  if (notification.user_id && notification.user_id !== user.id) return false;

  const roles = notification.recipient_roles || [];
  if (roles.length > 0 && !roles.includes(user.role)) return false;

  const departments = notification.recipient_departments || [];
  const scope = departmentScope(user);
  return scope === null || departments.length === 0 || departments.includes(scope);
}

module.exports = { departmentScope, canSeeConflict, canSeeNotification };
