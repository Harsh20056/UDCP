const { User, AuditLog } = require('../models');
const userService = require('../services/user.service');

async function getPendingStaff(req, res, next) {
  try {
    const pending = await User.findAll({
      where: { status: 'PENDING_APPROVAL' },
    });
    // Match mock: returns flat array directly
    return res.json(pending.map(userService.forAdmin));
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

      return res.json(userService.forAdmin(user));
    } catch (err) {
      next(err);
    }
  };
}

const approveUser = decideUser('ACTIVE', 'USER_APPROVED', 'Approved');
const rejectUser = decideUser('REJECTED', 'USER_REJECTED', 'Rejected');

async function list(req, res, next) {
  try {
    return res.json(await userService.listUsers(req.query));
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    return res.json(await userService.updateUser(req.params.id, req.body, req.user));
  } catch (err) {
    next(err);
  }
}

async function updateMe(req, res, next) {
  try {
    return res.json(await userService.updateProfile(req.user.id, req.body));
  } catch (err) {
    next(err);
  }
}

module.exports = { list, update, updateMe, getPendingStaff, approveUser, rejectUser };
