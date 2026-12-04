'use strict';
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const ApiError = require('../utils/ApiError');

const DAY_MS = 86400000;

/**
 * Admin views are deliberately limited to account-level facts and counts. An admin can see who
 * has an account and how big the system is, but NOT anyone's transactions, budgets or goals:
 * "administrator" here means running the service, not reading people's finances.
 */
async function getStats(now = new Date()) {
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const [users, admins, newUsers7d, transactions] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ createdAt: { $gte: weekAgo } }),
    Transaction.estimatedDocumentCount(),
  ]);
  return { users, admins, newUsers7d, transactions };
}

async function listUsers({ page, limit }) {
  const [items, total] = await Promise.all([
    User.find({}).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
      .select('name email role createdAt').lean(),
    User.countDocuments({}),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}

/** Guards: no self-changes (avoids locking yourself out) and never remove the last admin. */
async function setRole(actorId, targetId, role) {
  if (String(actorId) === String(targetId)) {
    throw ApiError.badRequest('You cannot change your own role');
  }
  const target = await User.findById(targetId).select('name email role');
  if (!target) throw ApiError.notFound('User not found');
  if (target.role === role) return target;

  if (target.role === 'admin' && role !== 'admin') {
    const otherAdmins = await User.countDocuments({ role: 'admin', _id: { $ne: target._id } });
    if (otherAdmins < 1) throw ApiError.badRequest('Cannot remove the last admin');
  }
  target.role = role;
  await target.save();
  return target;
}

module.exports = { getStats, listUsers, setRole };
