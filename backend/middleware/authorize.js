'use strict';
const ApiError = require('../utils/ApiError');

/**
 * Role check. Use AFTER `protect` (which loads req.user from the database):
 *   router.use(protect, authorize('admin'));
 * The role comes from the database on every request, not from the JWT, so demoting an admin
 * takes effect immediately instead of when their token expires.
 */
const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized('Authentication required'));
  if (!roles.includes(req.user.role)) return next(ApiError.forbidden('You do not have permission to do that'));
  return next();
};

module.exports = { authorize };
