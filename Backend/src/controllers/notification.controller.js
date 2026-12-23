const { Notification, NotificationRead, User } = require('../models');
const { canSeeNotification } = require('../utils/access');

// The notifications this user may see, each with their own read mark (if any) in `reads`
async function findVisible(user) {
  const notifications = await Notification.findAll({
    include: [{ model: NotificationRead, as: 'reads', where: { user_id: user.id }, required: false }],
    order: [['created_at', 'DESC']],
  });
  return notifications.filter(n => canSeeNotification(user, n));
}

// is_read marks notifications that count as read for everyone, such as old demo ones
const isRead = (n) => n.is_read || n.reads.length > 0;

function saveReads(user, notificationIds) {
  return NotificationRead.bulkCreate(
    notificationIds.map(id => ({ user_id: user.id, notification_id: id })),
    { ignoreDuplicates: true }
  );
}

async function list(req, res, next) {
  try {
    const filtered = await findVisible(req.user);

    const data = filtered.map(n => {
      const nj = n.toJSON();
      return {
        id: nj.id,
        type: nj.type,
        title: nj.title,
        message: nj.message,
        projectId: nj.related_project_id,
        conflictId: nj.related_conflict_id,
        read: isRead(nj),
        recipientRoles: nj.recipient_roles || [],
        recipientDepartments: nj.recipient_departments || [],
        createdAt: nj.created_at,
      };
    });

    const unread = data.filter(n => !n.read).length;

    return res.json({ data, total: data.length, unread });
  } catch (err) {
    next(err);
  }
}

async function markRead(req, res, next) {
  try {
    const notif = await Notification.findByPk(req.params.id);
    if (!notif || !canSeeNotification(req.user, notif)) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    await saveReads(req.user, [notif.id]);
    return res.json({ message: 'Marked as read.' });
  } catch (err) {
    next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    const unread = (await findVisible(req.user)).filter(n => !isRead(n));
    if (unread.length > 0) await saveReads(req.user, unread.map(n => n.id));
    return res.json({ message: 'All marked as read.' });
  } catch (err) {
    next(err);
  }
}

const DEFAULT_PREFERENCES = {
  email: true,
  sms: false,
  conflictAlerts: true,
  approvalUpdates: true,
  projectUpdates: true,
};

function getPreferences(req, res) {
  return res.json({ ...DEFAULT_PREFERENCES, ...req.user.notification_preferences });
}

async function updatePreferences(req, res, next) {
  try {
    const preferences = { ...DEFAULT_PREFERENCES, ...req.user.notification_preferences, ...req.body };
    await User.update({ notification_preferences: preferences }, { where: { id: req.user.id } });
    return res.json(preferences);
  } catch (err) {
    next(err);
  }
}

module.exports = { list, markRead, markAllRead, getPreferences, updatePreferences };
