/**
 * Centralized error handler — mount last in app.js.
 * Only messages written for users are sent. Everything else is logged and answered in general terms,
 * because database and library errors reveal how the server works.
 */
function describe(err) {
  if (err.type === 'entity.too.large') return [413, 'The request is too large.', 'TOO_LARGE'];
  if (err.type === 'entity.parse.failed') return [400, 'The request could not be read.', 'BAD_REQUEST'];
  if (err.name === 'SequelizeUniqueConstraintError') return [409, 'This already exists.', 'ALREADY_EXISTS'];

  // Postgres class 22: a value of the wrong type, length or range
  if (err.name === 'SequelizeValidationError' || err.parent?.code?.startsWith('22')) {
    return [400, 'Some of the information is not valid.', 'VALIDATION_ERROR'];
  }

  // Errors thrown on purpose by the services set statusCode; other libraries' errors don't get here
  if (err.statusCode >= 400 && err.statusCode < 500 && !err.type) {
    return [err.statusCode, err.message, `ERR_${err.statusCode}`];
  }
  if (err.status >= 400 && err.status < 500) return [err.status, 'The request is not valid.', 'BAD_REQUEST'];
  return [500, 'Something went wrong. Please try again.', 'ERR_500'];
}

function errorHandler(err, req, res, next) {
  const [status, message, code] = describe(err);

  console.error('ERROR:', err.message);
  if (status === 500) console.error(err.stack);

  if (res.headersSent) return next(err);
  return res.status(status).json({ success: false, message, error: { message, code } });
}

module.exports = errorHandler;
