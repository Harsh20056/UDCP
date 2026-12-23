const { readLogin, isLoggedOut } = require('../services/session.service');
const { User } = require('../models');

/**
 * Set up Socket.io connection handling.
 * On connect, authenticates with the login cookie and loads the user, whose role and department
 * decide which notifications they are sent.
 */
function setupNotificationSocket(io) {
  io.use(async (socket, next) => {
    const login = readLogin(socket.handshake.headers);
    if (!login) return next(new Error('Authentication required'));

    try {
      if (await isLoggedOut(login)) return next(new Error('Authentication required'));
      const user = await User.findByPk(login.userId, { attributes: ['id', 'role', 'department', 'status'] });
      if (!user || user.status !== 'ACTIVE') return next(new Error('Account not active'));
      socket.user = user.toJSON();
      socket.loginId = login.jti;
      socket.expiresAt = login.exp * 1000;
      next();
    } catch (err) {
      next(new Error('Could not connect'));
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
