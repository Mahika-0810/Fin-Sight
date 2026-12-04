'use strict';
const asyncHandler = require('../utils/asyncHandler');
const svc = require('../services/recurringService');

// GET /api/recurring
const list = asyncHandler(async (req, res) => {
  await svc.materializeDue(req.user._id);
  res.json({ success: true, rules: await svc.listRules(req.user._id) });
});

// POST /api/recurring
const create = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, rule: await svc.createRule(req.user._id, req.body) });
});

// PATCH /api/recurring/:id
const update = asyncHandler(async (req, res) => {
  res.json({ success: true, rule: await svc.updateRule(req.user._id, req.params.id, req.body) });
});

// DELETE /api/recurring/:id   (already-generated transactions are kept)
const remove = asyncHandler(async (req, res) => {
  await svc.deleteRule(req.user._id, req.params.id);
  res.json({ success: true, message: 'Recurring rule deleted. Past transactions were kept.' });
});

module.exports = { list, create, update, remove };
