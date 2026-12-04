'use strict';
const asyncHandler = require('../utils/asyncHandler');
const { getDashboard } = require('../services/dashboardQueries');

// GET /api/dashboard?month=YYYY-MM   (month optional: defaults to the latest month with data)
const dashboard = asyncHandler(async (req, res) => {
  const data = await getDashboard(req.user._id, req.validatedQuery.month, req.user.currency || 'INR');
  res.json({ success: true, ...data });
});

module.exports = { dashboard };
