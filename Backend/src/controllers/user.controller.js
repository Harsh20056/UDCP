const { User, AuditLog } = require('../models');

async function getPendingStaff(req, res, next) {
  try {
    const pending = await User.findAll({
      where: { status: 'PENDING_APPROVAL' },
      attributes: { exclude: ['password_hash'] },
    });
    // Match mock: returns flat array directly
    return res.json(pending.map(u => u.toJSON()));
  } catch (err) {
    next(err);
  }
}

/**
 * Approve or reject a staff account. Only accounts still waiting can be decided, so nobody
 * can lock out a working account (or their own), and of two decisions at once only one counts.
 */
function decideUser(status, action, verb) {
  return async (req, res, next) => {
    try {
      const [count, [user]] = await User.update({ status }, {
        where: { id: req.params.id, status: 'PENDING_APPROVAL' },
        returning: true,
      });
      if (!count) {
        const exists = await User.findByPk(req.params.id, { attributes: ['id'] });
        return exists
          ? res.status(409).json({ message: 'This account is not waiting for approval.' })
          : res.status(404).json({ message: 'User not found' });
      }

      await AuditLog.create({
        user_id: req.user.id,
        action,
        target_type: 'user',
        target_id: user.id,
        details: `${verb} staff account for ${user.name}`,
      });

      const safeUser = user.toJSON();
      delete safeUser.password_hash;
      return res.json(safeUser);
    } catch (err) {
      next(err);
    }
  };
}

const approveUser = decideUser('ACTIVE', 'USER_APPROVED', 'Approved');
const rejectUser = decideUser('REJECTED', 'USER_REJECTED', 'Rejected');

module.exports = { getPendingStaff, approveUser, rejectUser };
