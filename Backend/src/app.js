const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const routes = require('./routes');
const errorHandler = require('./middlewares/errorHandler');
const sameOrigin = require('./middlewares/sameOrigin');
const { fromWebsite } = require('./middlewares/fromWebsite');
const env = require('./config/env');

const app = express();

// Number of proxies in front of the app, so req.ip is the visitor and not the proxy.
// Leave unset when there is none: visitors could then fake their address.
app.set('trust proxy', Number(process.env.TRUST_PROXY) || false);

// ─── Global Middleware ──────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: env.CLIENT_URL,
  credentials: true,
}));
app.use(morgan('dev'));
app.use('/api', fromWebsite);
app.use(sameOrigin);
app.use(express.json({ limit: '100kb' }));

// ─── Health Check ───────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── API Routes ─────────────────────────────────────────────────────────────
// Vercel forwards these replies: tell it, and browsers, never to keep a copy
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
}, routes);

// ─── Centralized Error Handler (must be last) ──────────────────────────────
app.use(errorHandler);

module.exports = app;