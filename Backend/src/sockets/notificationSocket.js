const { verifyToken, readSessionToken } = require('../utils/tokenUtils');
const { User } = require('../models');

/**
 * Set up Socket.io connection handling.
 * On connect, authenticates with the login cookie and loads the user, whose role and department
 * decide which notifications they are sent.
 */
function setupNotificationSocket(io) {
  io.use(async (socket, next) => {
    const token = readSessionToken(socket.handshake.headers);
    if (!token) return next(new Error('Authentication required'));

    try {
      const decoded = verifyToken(token);
      const user = await User.findByPk(decoded.userId, { attributes: ['id', 'role', 'department', 'status'] });
      if (!user || user.status !== 'ACTIVE') return next(new Error('Account not active'));
      socket.user = user.toJSON();
      socket.expiresAt = decoded.exp * 1000;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`[Socket] User ${socket.user.id} connected`);

    // Stop live notices when the login expires
    const expiry = setTimeout(() => socket.disconnect(true), socket.expiresAt - Date.now());

    socket.on('disconnect', () => {
      clearTimeout(expiry);
      console.log(`[Socket] User ${socket.user.id} disconnected`);
    });
  });
}

module.exports = { setupNotificationSocket };
