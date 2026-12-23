/**
 * TLS settings for the database connection, shared by the app and the migrations.
 *
 * By default it is off for a database on this computer or on a private network (a host
 * name without a dot, such as Render's internal address). For any other host, such as Neon,
 * it is on and the server's certificate must be valid.
 * Set DATABASE_SSL to override:
 *   off      no encryption
 *   require  encrypted, without checking the server's certificate
 *   verify   encrypted, and the certificate must be valid
 * An sslmode in the address itself (Neon's has one) wins over this file, and the pg driver
 * then checks the certificate as well.
 */
function databaseSsl(url = process.env.DATABASE_URL, mode = process.env.DATABASE_SSL) {
  if (mode && !['off', 'require', 'verify'].includes(mode)) {
    throw new Error('DATABASE_SSL must be off, require or verify.');
  }
  const { hostname } = new URL(url);
  const isPrivate = !hostname.includes('.') || hostname === '127.0.0.1';
  const effective = mode || (isPrivate ? 'off' : 'verify');
  return effective === 'off' ? false : { require: true, rejectUnauthorized: effective === 'verify' };
}

module.exports = databaseSsl;
