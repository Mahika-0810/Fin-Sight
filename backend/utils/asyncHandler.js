'use strict';

/**
 * Express 4 does not catch rejected promises from async route handlers.
 * Wrapping them forwards any error to next(), i.e. our error middleware.
 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;
