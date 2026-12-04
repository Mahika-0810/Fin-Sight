'use strict';
const { env } = require('../config/env');

function notFound(req, res, next) {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.statusCode = 404;
  next(err);
}

// Express recognises error middleware by its 4-argument signature.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Malformed JSON body from express.json()
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON body' });
  }
  // Mongoose: bad ObjectId, e.g. /transactions/not-an-id
  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: `Invalid ${err.path}` });
  }
  // Mongoose: schema validation failed
  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.fromEntries(
      Object.entries(err.errors).map(([k, v]) => [k, v.message])
    );
    return res.status(400).json({ success: false, message: 'Validation failed', details });
  }
  // Mongo duplicate key (unique index)
  if (err.code === 11000) {
    return res.status(409).json({ success: false, message: 'Duplicate value' });
  }

  const status = err.statusCode || 500;
  // Never leak internals for unexpected errors in production.
  const message = status === 500 && env.isProd ? 'Internal server error' : err.message;

  if (status >= 500) console.error('[error]', err);

  res.status(status).json({
    success: false,
    message,
    ...(err.details && { details: err.details }),
    ...(!env.isProd && status === 500 && { stack: err.stack }),
  });
}

module.exports = { notFound, errorHandler };
