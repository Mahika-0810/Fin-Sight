'use strict';
const asyncHandler = require('../utils/asyncHandler');
const admin = require('../services/adminService');

// GET /api/admin/stats
const stats = asyncHandler(async (req, res) => {
  res.json({ success: true, stats: await admin.getStats() });
});

// GET /api/admin/users?page=&limit=
const users = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await admin.listUsers(req.validatedQuery)) });
});

// PATCH /api/admin/users/:id/role   { role }
const changeRole = asyncHandler(async (req, res) => {
  const user = await admin.setRole(req.user._id, req.params.id, req.body.role);
  res.json({ success: true, user: { id: String(user._id), name: user.name, email: user.email, role: user.role } });
});

module.exports = { stats, users, changeRole };
