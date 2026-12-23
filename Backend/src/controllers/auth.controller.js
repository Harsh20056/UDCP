const authService = require('../services/auth.service');
const userService = require('../services/user.service');
const { readLogin, endLogin } = require('../services/session.service');
const { setSessionCookie, clearSessionCookie } = require('../utils/tokenUtils');

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const { token, ...result } = await authService.login(email, password, req.ip);
    // The token goes in a cookie only, never in the reply, so page scripts cannot read it
    if (token) setSessionCookie(res, token);
    return res.json(result);
  } catch (err) {
    if (err.statusCode === 401) {
      return res.status(401).json({ message: err.message });
    }
    if (err.statusCode === 403) {
      return res.status(403).json({ message: err.message });
    }
    next(err);
  }
}

async function register(req, res, next) {
  try {
    const result = await authService.register(req.body);
    return res.status(201).json(result);
  } catch (err) {
    if (err.statusCode === 409) {
      return res.status(409).json({ message: err.message });
    }
    next(err);
  }
}

// Needs no valid login, so an expired session can be cleared too
async function logout(req, res, next) {
  clearSessionCookie(res);
  try {
    const login = readLogin(req.headers);
    if (login) await endLogin(login);
    return res.status(204).end();
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    setSessionCookie(res, await userService.changePassword(req.user.id, currentPassword, newPassword));
    return res.json({ message: 'Password changed.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { login, register, logout, changePassword };
