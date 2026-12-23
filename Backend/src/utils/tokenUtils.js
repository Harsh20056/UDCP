const jwt = require('jsonwebtoken');
const env = require('../config/env');

const ALGORITHM = 'HS256';
const EXPIRES_IN = '8h'; // same as the session length in the website's AuthContext

function signToken(payload) {
  return jwt.sign(payload, env.JWT_SECRET, { algorithm: ALGORITHM, expiresIn: EXPIRES_IN });
}

function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] });
}

module.exports = { signToken, verifyToken };
