const bcrypt = require('bcrypt');
const { randomBytes } = require('crypto');
const { User, AuditLog } = require('../models');
const { signToken } = require('../utils/tokenUtils');
const { ROLES, ACCOUNT_STATUS } = require('../config/constants');

const HASH_ROUNDS = 10;

// Compared against when no account matches, so response times don't reveal which emails exist
const UNKNOWN_USER_HASH = bcrypt.hashSync(randomBytes(16).toString('hex'), HASH_ROUNDS);

/**
 * Register a new user.
 * Citizens → ACTIVE immediately. Staff → PENDING_APPROVAL.
 */
async function register(data) {
  const existing = await User.findOne({ where: { email: data.email } });
  if (existing) {
    const err = new Error('Email already registered.');
    err.statusCode = 409;
    throw err;
  }

  const password_hash = await bcrypt.hash(data.password, HASH_ROUNDS);
  const isCitizen = data.accountType === 'citizen';
  const status = isCitizen ? ACCOUNT_STATUS.ACTIVE : ACCOUNT_STATUS.PENDING_APPROVAL;

  const user = await User.create({
    name: data.name,
    email: data.email,
    password_hash,
    role: isCitizen ? ROLES.PUBLIC_VIEWER : data.role,
    department: isCitizen ? null : data.department,
    status,
    designation: data.designation || '',
    phone: data.phone || '',
  });

  const safeUser = user.toJSON();
  delete safeUser.password_hash;
  return { user: safeUser };
}

function logFailedLogin(user, email, reason, ip) {
  return AuditLog.create({
    user_id: user?.id ?? null,
    action: 'USER_LOGIN_FAILED',
    target_type: 'auth',
    details: `Failed login for ${email.slice(0, 254)} from ${ip}: ${reason}`,
  });
}

/**
 * Login — returns token + user for ACTIVE users.
 * Returns pending flag for PENDING_APPROVAL users instead of a token.
 */
async function login(email, password, ip) {
  const user = await User.findOne({ where: { email } });
  const valid = await bcrypt.compare(password, user ? user.password_hash : UNKNOWN_USER_HASH);
  if (!user || !valid) {
    await logFailedLogin(user, email, user ? 'wrong password' : 'no such account', ip);
    const err = new Error('Invalid email or password.');
    err.statusCode = 401;
    throw err;
  }

  const safeUser = user.toJSON();
  delete safeUser.password_hash;

  // If user is pending approval, let the frontend know
  if (user.status === ACCOUNT_STATUS.PENDING_APPROVAL) {
    await logFailedLogin(user, email, 'account waiting for approval', ip);
    return { token: null, user: safeUser, pendingApproval: true };
  }

  if (user.status === ACCOUNT_STATUS.REJECTED) {
    await logFailedLogin(user, email, 'account rejected', ip);
    const err = new Error('Account has been rejected.');
    err.statusCode = 403;
    throw err;
  }

  await AuditLog.create({
    user_id: user.id,
    action: 'USER_LOGIN',
    target_type: 'auth',
    details: `${user.name} logged in`,
  });

  const token = signToken({ userId: user.id, role: user.role, department: user.department });
  return { token, user: safeUser };
}

/**
 * Get current user from JWT payload.
 */
async function getMe(userId) {
  const user = await User.findByPk(userId, {
    attributes: { exclude: ['password_hash'] },
  });
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }
  return user.toJSON();
}

module.exports = { register, login, getMe };
