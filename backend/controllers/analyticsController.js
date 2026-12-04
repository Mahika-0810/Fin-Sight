'use strict';
const asyncHandler = require('../utils/asyncHandler');
const { getAnalytics } = require('../services/analyticsQueries');

// GET /api/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD
const analytics = asyncHandler(async (req, res) => {
  const { from, to } = req.validatedQuery;
  res.json({ success: true, currency: req.user.currency || 'INR', ...(await getAnalytics(req.user._id, from, to)) });
});

module.exports = { analytics };
