/**
 * Checks req.body (or req.query) against a Zod schema and replaces it with the cleaned data.
 * Usage: router.post('/projects', validate(projectSchema), controller);
 *        router.get('/projects', validate(listSchema, 'query'), controller);
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const message = result.error.issues
        .map(issue => (issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
        .join(', ');
      return res.status(400).json({ success: false, message, error: { message, code: 'VALIDATION_ERROR' } });
    }
    // req.query is a getter in Express 5, so it has to be redefined
    Object.defineProperty(req, source, { value: result.data, writable: true, configurable: true, enumerable: true });
    next();
  };
}

module.exports = validate;
