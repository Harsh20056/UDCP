require('dotenv').config();

const http = require('http');
const { Server } = require('socket.io');
const app = require('./src/app');
const env = require('./src/config/env');
const { sequelize } = require('./src/models');
const { setupNotificationSocket } = require('./src/sockets/notificationSocket');
const { cameFromWebsite } = require('./src/middlewares/fromWebsite');
const { setIO } = require('./src/services/notification.service');

const PORT = process.env.PORT || 5000;

// Create HTTP server and attach Socket.io
const server = http.createServer(app);
const io = new Server(server, {
  path: '/api/socket.io', // under /api, so Vercel forwards it with the rest
  allowRequest: (req, done) => done(null, cameFromWebsite(req)),
  cors: {
    origin: env.CLIENT_URL,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Set up Socket.io handlers
setupNotificationSocket(io);

// Pass io to notification service for live push
setIO(io);

// Test database connection and start server
async function start() {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connected successfully');

    server.listen(PORT, () => {
      console.log(`🚀 UDCP Backend running on http://localhost:${PORT}`);
      console.log(`📡 Socket.io attached`);
      console.log(`🌐 CORS origin: ${env.CLIENT_URL}`);
    });
  } catch (err) {
    console.error('❌ Database connection failed:', err.message);
    process.exit(1);
  }
}

start();