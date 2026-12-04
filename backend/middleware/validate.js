'use strict';
const ApiError = require('../utils/ApiError');

function toDetails(zodError) {
  const details = {};
  for (const issue of zodError.issues) {
    const field = issue.path.join('.') || 'body';
    if (!details[field]) details[field] = issue.message; // first message per field
  }
  return details;
}

/**
 * validate(schema) checks req.body (or req[source], e.g. 'query') against a zod schema.
 * On success the request value is replaced with the parsed data (trimmed, defaults applied),
 * so controllers only see clean, expected fields; unknown fields are dropped.
 * On failure it responds 400 with per-field messages: { details: { email: "..." } }.
 *
 * For 'query' the parsed result is stored on req.validatedQuery because Express 5 makes
 * req.query read-only; we use the same name on Express 4 so upgrading is painless.
 */
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) return next(ApiError.badRequest('Validation failed', toDetails(result.error)));
  if (source === 'query') req.validatedQuery = result.data;
  else req[source] = result.data;
  return next();
};

module.exports = validate;
