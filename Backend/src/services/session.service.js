const { Op } = require('sequelize');
const { RevokedLogin } = require('../models');
const { verifyToken, readSessionToken } = require('../utils/tokenUtils');
const { disconnectLogin } = require('./notification.service');

/** The login token's contents, or null if it is missing, altered, expired or has no ID. */
function readLogin(headers) {
  try {
    const login = verifyToken(readSessionToken(headers));
    return login.jti ? login : null;
  } catch {
    return null;
  }
}

async function isLoggedOut(login) {
  return Boolean(await RevokedLogin.findByPk(login.jti));
}

/** False once the user's password or account changed after this login. */
function isCurrent(login, user) {
  return (login.version ?? 0) === user.token_version;
}

/** End a login for good, so a copy of its cookie stops working too. */
async function endLogin(login) {
  await RevokedLogin.bulkCreate(
    [{ id: login.jti, expires_at: new Date(login.exp * 1000) }],
    { ignoreDuplicates: true }
  );
  disconnectLogin(login.jti);
  await RevokedLogin.destroy({ where: { expires_at: { [Op.lt]: new Date() } } });
}

module.exports = { readLogin, isLoggedOut, isCurrent, endLogin };
