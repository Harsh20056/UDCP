const bcrypt = require('bcrypt');
const { Op, literal } = require('sequelize');
const { User, AuditLog, sequelize } = require('../models');
const { ROLES, ACCOUNT_STATUS, STAFF_ROLES } = require('../config/constants');
const { DEMO_EMAILS, isDemoAccount } = require('../config/demoAccounts');
const { maskContact } = require('../utils/privacy');
const { signToken } = require('../utils/tokenUtils');
const { HASH_ROUNDS } = require('./auth.service');

const refuse = (statusCode, message) => Object.assign(new Error(message), { statusCode });
const endAllLogins = literal('token_version + 1');

/** Someone else's account, as shown to admins. The demo accounts' emails are public anyway. */
function forAdmin(user) {
  const isDemo = isDemoAccount(user);
  return { ...(isDemo ? user.toSafeJSON() : maskContact(user.toSafeJSON())), isDemo };
}

async function listUsers({ search, role, status, page, limit }) {
  const where = {};
  if (role) where.role = role;
  if (status) where.status = status;
  if (search) {
    // % and _ mean "anything" to the database, so look for them as plain characters
    const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
    // Hidden emails can't be searched: trying one letter after another would reveal them
    where[Op.or] = [{ name: { [Op.iLike]: pattern } }, { email: { [Op.iLike]: pattern, [Op.in]: DEMO_EMAILS } }];
  }

  const { count, rows } = await User.findAndCountAll({
    where,
    order: [['name', 'ASC'], ['id', 'ASC']],
    limit,
    offset: (page - 1) * limit,
  });
  return { data: rows.map(forAdmin), total: count, page, limit };
}

/**
 * Change someone's role or department, or stop or restart their account.
 * Admins can't be changed here, so there is always one left. The person is logged out.
 */
async function updateUser(id, changes, admin) {
  return sequelize.transaction(async (transaction) => {
    const user = await User.findByPk(id, { lock: transaction.LOCK.UPDATE, transaction });
    if (!user) throw refuse(404, 'User not found');
    if (user.role === ROLES.ADMIN) throw refuse(403, 'Admin accounts cannot be changed here.');
    if (isDemoAccount(user)) throw refuse(403, 'This is a shared demo account, so it cannot be changed.');
    if (![ACCOUNT_STATUS.ACTIVE, ACCOUNT_STATUS.DISABLED].includes(user.status)) {
      throw refuse(409, 'This account has not been approved yet.');
    }
    if ((changes.role || changes.department) && !STAFF_ROLES.includes(user.role)) {
      throw refuse(400, 'Only staff accounts have a role and department to change.');
    }

    const changed = Object.keys(changes).filter(k => changes[k] !== undefined && changes[k] !== user[k]);
    if (changed.length === 0) return forAdmin(user);

    const pick = () => Object.fromEntries(changed.map(k => [k, user[k]]));
    const before = pick();
    for (const key of changed) user[key] = changes[key];
    const after = pick();
    user.token_version += 1;
    await user.save({ transaction });

    await AuditLog.create({
      user_id: admin.id,
      action: 'USER_UPDATED',
      target_type: 'user',
      target_id: user.id,
      details: `Changed ${user.name}'s account: ${changed.map(k => `${k} from ${before[k]} to ${after[k]}`).join(', ')}`,
      before_state: before,
      after_state: after,
    }, { transaction });

    return forAdmin(user);
  });
}

async function updateProfile(id, { name, phone, designation }) {
  const user = await User.findByPk(id);
  await user.update({ name, phone, designation });
  await AuditLog.create({
    user_id: id,
    action: 'USER_PROFILE_UPDATED',
    target_type: 'user',
    target_id: id,
    details: `${user.name} updated their profile`,
  });
  return user.toSafeJSON();
}

/** Change your own password. Ends every login and returns a token for a new one. */
async function changePassword(id, currentPassword, newPassword) {
  const user = await User.findByPk(id);
  if (isDemoAccount(user)) throw refuse(403, 'This is a shared demo account, so its password cannot be changed.');
  // Not a 401: the website would treat that as an ended login
  if (!(await bcrypt.compare(currentPassword, user.password_hash))) throw refuse(400, 'Your current password is wrong.');
  if (currentPassword === newPassword) throw refuse(400, 'Please choose a password that is different from your current one.');

  await user.update({ password_hash: await bcrypt.hash(newPassword, HASH_ROUNDS), token_version: endAllLogins });
  await user.reload();
  await AuditLog.create({
    user_id: id,
    action: 'USER_PASSWORD_CHANGED',
    target_type: 'user',
    target_id: id,
    details: `${user.name} changed their password`,
  });
  return signToken(user);
}

module.exports = { forAdmin, listUsers, updateUser, updateProfile, changePassword };
