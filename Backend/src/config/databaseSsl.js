/**
 * TLS settings for the database connection, shared by the app and the migrations.
 *
 * By default it is off for a database on this computer or on a private network (a host
 * name without a dot, such as Render's internal address), and on for any other host.
 * Set DATABASE_SSL to override:
 *   off      no encryption
 *   require  encrypted, without checking the server's certificate
 *   verify   encrypted, and the certificate must be valid (safest, if the provider supports it)
 */
function databaseSsl(url = process.env.DATABASE_URL, mode = process.env.DATABASE_SSL) {
  if (mode && !['off', 'require', 'verify'].includes(mode)) {
    throw new Error('DATABASE_SSL must be off, require or verify.');
  }
  const { hostname } = new URL(url);
  const isPrivate = !hostname.includes('.') || hostname === '127.0.0.1';
  const effective = mode || (isPrivate ? 'off' : 'require');
  return effective === 'off' ? false : { require: true, rejectUnauthorized: effective === 'verify' };
}

module.exports = databaseSsl;
