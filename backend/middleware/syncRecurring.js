'use strict';
const { materializeDue } = require('../services/recurringService');

/**
 * Put after `protect` on routes that READ money data (transactions, dashboard, analytics,
 * budgets). It first creates any recurring transactions that have become due, so those screens
 * never miss them. There is no background scheduler: free hosting sleeps when idle, and
 * "generate when needed" is exact either way.
 * A failure here must not break the page the user asked for, so errors are logged and ignored.
 */
const syncRecurring = async (req, res, next) => {
  try {
    await materializeDue(req.user._id);
  } catch (err) {
    console.error('[recurring] could not generate due transactions:', err.message);
  }
  next();
};

module.exports = { syncRecurring };
