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

  // Only once it is saved: the website loads the list again as soon as it hears about it
  if (transaction) transaction.afterCommit(() => pushLive(notif));
  else await pushLive(notif);

  return notif;
}

/** Tell the connected users allowed to see a notification. Never fails the work that caused it. */
async function pushLive(notif) {
  try {
    const sockets = io ? [...io.sockets.sockets.values()] : [];
    if (!sockets.length) return;
    // Load them again: an account may have been stopped or changed since it connected
    const users = await User.findAll({
      where: { id: [...new Set(sockets.map(s => s.user.id))], status: 'ACTIVE' },
      attributes: ['id', 'role', 'department', 'notification_preferences', 'token_version'],
    });
    const active = new Map(users.map(u => [u.id, u]));
    for (const socket of sockets) {
      const user = active.get(socket.user.id);
      if (!user || user.token_version !== socket.tokenVersion) socket.disconnect(true);
      else if (canSeeNotification(user, notif)) socket.emit('notification:new', { id: notif.id });
    }
  } catch (err) {
    console.error('Could not send a live notification:', err.message);
  }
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

  const label = (status) => status.toLowerCase().replace(/_/g, ' ');
  const message = `${project.name} went from ${label(fromStatus)} to ${label(toStatus)}.`;

  // Admins and approvers see every department; the others only hear about their own projects
  const recipientRoles = ['admin', 'approver'];
  if (toStatus !== 'SUBMITTED') recipientRoles.push('department_planner', 'field_engineer');

  const notif = await createNotification({
    type,
    title,
    message,
    related_project_id: project.id,
    recipient_roles: recipientRoles,
    recipient_departments: [project.department],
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
