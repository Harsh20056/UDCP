const { AuditLog, User } = require('../models');
const { Op } = require('sequelize');

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * List audit logs with filtering.
 * Response shape matches frontend mock: { data, total, page, limit }.
 */
async function listAuditLogs(query) {
  const { user, action, targetId, dateFrom, dateTo, page = 1, limit = 25 } = query;
  const where = {};

  if (action) where.action = action;
  if (targetId) where.target_id = targetId;
  if (dateFrom || dateTo) {
    where.created_at = {};
    if (dateFrom) where.created_at[Op.gte] = new Date(dateFrom);
    if (dateTo) where.created_at[Op.lte] = new Date(dateTo);
  }

  // Match the user's name or ID, or the details (where failed logins keep the email)
  if (user) {
    const users = await User.findAll({
      where: UUID.test(user) ? { id: user } : { name: { [Op.iLike]: `%${user}%` } },
      attributes: ['id'],
    });
    where[Op.or] = [
      { user_id: { [Op.in]: users.map(u => u.id) } },
      { details: { [Op.iLike]: `%${user}%` } },
    ];
  }

  const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);
  const { count, rows } = await AuditLog.findAndCountAll({
    where,
    include: [{ model: User, as: 'user', attributes: ['id', 'name'] }],
    order: [['created_at', 'DESC']],
    limit: parseInt(limit),
    offset,
  });

  const data = rows.map(row => {
    const r = row.toJSON();
    return {
      id: r.id,
      userId: r.user_id,
      userName: r.user ? r.user.name : 'Unknown',
      action: r.action,
      resource: r.target_type,
      resourceId: r.target_id,
      details: r.details,
      timestamp: r.created_at,
    };
  });

  return { data, total: count, page: parseInt(page), limit: parseInt(limit) };
}

module.exports = { listAuditLogs };
