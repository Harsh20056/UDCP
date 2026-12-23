const { Notification, CommunicationLog, User } = require('../models');
const { canSeeNotification } = require('../utils/access');

// Socket.io instance — set from server.js
let io = null;
function setIO(ioInstance) { io = ioInstance; }

/** Stop live notices for a login that has ended. */
function disconnectLogin(loginId) {
  if (!io) return;
  for (const socket of io.sockets.sockets.values()) {
    if (socket.loginId === loginId) socket.disconnect(true);
  }
}

/**
 * Create a notification and optionally emit via Socket.io.
 */
async function createNotification(data, transaction = null) {
  const notif = await Notification.create(data, { transaction });

  // Push to the connected users allowed to see it
  const sockets = io ? [...io.sockets.sockets.values()] : [];
  if (sockets.length) {
    // Load them again: an account may have been stopped or changed since it connected
    const users = await User.findAll({
      where: { id: [...new Set(sockets.map(s => s.user.id))], status: 'ACTIVE' },
      attributes: ['id', 'role', 'department'],
      transaction,
    });
    const active = new Map(users.map(u => [u.id, u]));
    for (const socket of sockets) {
      const user = active.get(socket.user.id);
      if (!user) socket.disconnect(true);
      else if (canSeeNotification(user, notif)) socket.emit('notification:new', notif.toJSON());
    }
  }

  return notif;
}

/**
 * Create a simulated communication log entry (email/SMS).
 */
async function createCommunicationLog(data, transaction = null) {
  return CommunicationLog.create(data, { transaction });
}

/**
 * Notify about a status change.
 */
async function notifyStatusChange(project, fromStatus, toStatus, user, transaction) {
  const typeMap = {
    SUBMITTED: 'PROJECT_SUBMITTED',
    APPROVED: 'APPROVAL_GRANTED',
    REJECTED: 'APPROVAL_REJECTED',
  };

  const type = typeMap[toStatus] || 'PROJECT_UPDATED';
  const title = toStatus === 'APPROVED'
    ? `Project Approved: ${project.name}`
    : toStatus === 'REJECTED'
    ? `Project Rejected: ${project.name}`
    : toStatus === 'SUBMITTED'
    ? `New Project Registered: ${project.name}`
    : `Project Updated: ${project.name}`;

  const message = `${project.name} status changed from ${fromStatus} to ${toStatus}.`;

  const recipientRoles = ['admin', 'approver'];
  if (toStatus === 'APPROVED' || toStatus === 'REJECTED') {
    recipientRoles.push('department_planner');
  }

  const notif = await createNotification({
    type,
    title,
    message,
    related_project_id: project.id,
    recipient_roles: recipientRoles,
    is_read: false,
  }, transaction);

  // Simulated email
  await createCommunicationLog({
    channel: 'EMAIL',
    recipient: 'notifications@udcp.gov',
    subject: `[UDCP] ${title}`,
    body: message,
    related_notification_id: notif.id,
  }, transaction);

  return notif;
}

/**
 * Notify the departments involved about a saved conflict.
 */
async function notifyConflictDetected(project, conflict, transaction) {
  const notif = await createNotification({
    type: 'CONFLICT_DETECTED',
    title: `Conflict Detected: ${project.name}`,
    message: `A ${conflict.risk_level} risk conflict (score: ${conflict.conflict_score}/100) has been detected involving ${conflict.departments_involved.join(', ')}.`,
    related_project_id: project.id,
    related_conflict_id: conflict.id,
    recipient_roles: ['admin', 'approver', 'department_planner'],
    recipient_departments: conflict.departments_involved,
    is_read: false,
  }, transaction);

  // Simulated email
  await createCommunicationLog({
    channel: 'EMAIL',
    recipient: 'notifications@udcp.gov',
    subject: `[UDCP Alert] Conflict Detected — ${conflict.road_name || project.name}`,
    body: `A ${conflict.risk_level} risk scheduling conflict (Score: ${conflict.conflict_score}/100) has been detected. Departments involved: ${conflict.departments_involved.join(', ')}.`,
    related_notification_id: notif.id,
  }, transaction);

  return notif;
}

module.exports = { disconnectLogin, createNotification, createCommunicationLog, notifyStatusChange, notifyConflictDetected, setIO };
