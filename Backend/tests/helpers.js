const { execFile, spawn } = require('child_process');
const net = require('net');
const path = require('path');
const { promisify } = require('util');
const { Sequelize } = require('sequelize');
const env = require('../src/config/env');

const ROOT = path.join(__dirname, '..');
const SITE = 'http://localhost:5173';
const PROXY_KEY = 'only-for-the-automatic-tests-0123456789';

const freePort = () => new Promise((resolve, reject) => {
  const probe = net.createServer().once('error', reject).listen(0, () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});

/**
 * Starts the real server on its own new database filled with the demo data.
 * stop() ends the server and deletes that database. Your own database is not touched.
 */
async function startServer() {
  const url = new URL(env.DATABASE_URL);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('The tests only run against a database on this computer. Check DATABASE_URL in .env.');
  }
  const admin = new Sequelize(env.DATABASE_URL, { logging: false });
  const name = `udcp_test_${process.pid}`;
  url.pathname = `/${name}`;
  const port = await freePort();
  const childEnv = {
    ...process.env, DATABASE_URL: url.toString(), PORT: port, CLIENT_URL: SITE, NODE_ENV: 'test', JWT_SECRET: env.JWT_SECRET, PROXY_KEY,
  };

  let server;
  async function stop() {
    if (server) {
      const ended = new Promise(resolve => server.once('exit', resolve));
      if (server.exitCode === null && server.kill()) await ended;
    }
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.close();
  }

  await admin.query(`CREATE DATABASE "${name}"`);
  try {
    const cli = require.resolve('sequelize-cli/lib/sequelize');
    for (const command of ['db:migrate', 'db:seed:all']) {
      await promisify(execFile)(process.execPath, [cli, command], { cwd: ROOT, env: childEnv });
    }
    server = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: childEnv, stdio: 'ignore' });
    const base = `http://localhost:${port}`;
    for (let tries = 0; ; tries += 1) {
      if (await fetch(`${base}/health`).then(r => r.ok, () => false)) break;
      if (tries === 100 || server.exitCode !== null) throw new Error('The test server did not start');
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return { base, stop };
  } catch (err) {
    await stop();
    throw err;
  }
}

/** Someone using the website. Keeps the login cookie, like a browser. */
function visitor(base) {
  const me = {
    cookie: '',
    async call(method, address, body) {
      const res = await fetch(`${base}/api${address}`, {
        method,
        headers: { Origin: SITE, 'x-proxy-key': PROXY_KEY, Cookie: me.cookie, ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body),
      });
      const cookie = res.headers.getSetCookie().find(c => c.startsWith('udcp_session='));
      if (cookie) me.cookie = cookie.split(';')[0];
      const text = await res.text();
      return { status: res.status, body: text ? JSON.parse(text) : null };
    },
    get: (address) => me.call('GET', address),
    post: (address, body) => me.call('POST', address, body),
    login: (email, password) => me.call('POST', '/auth/login', { email, password }),
  };
  return me;
}

module.exports = { startServer, visitor };
