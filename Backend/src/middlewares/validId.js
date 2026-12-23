const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** For router.param(): an ID that isn't a UUID can't exist, so answer 404 without asking the database. */
function validId(req, res, next, id) {
  if (!UUID.test(id)) return res.status(404).json({ message: 'Not found' });
  next();
}

module.exports = validId;
