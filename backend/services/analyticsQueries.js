'use strict';
const Transaction = require('../models/Transaction');
const { buildAnalytics, previousRange, daysBetween, granularityFor, addDays } = require('./analyticsService');

/**
 * One aggregation per period. $facet runs several sub-pipelines over the SAME matched documents
 * in a single pass, so totals, categories and the trend need one index scan instead of three.
 * `userId` must be an ObjectId (aggregate() does not cast); req.user._id already is.
 */
const match = (userId, from, to) => ({
  $match: { userId, date: { $gte: new Date(`${from}T00:00:00Z`), $lt: new Date(`${addDays(to, 1)}T00:00:00Z`) } },
});

const byType = [{ $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } }];
const byCategory = [
  { $match: { type: 'expense' } },
  { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
];
const trendFor = (granularity) => [
  {
    $group: {
      _id: {
        bucket: { $dateToString: { format: granularity === 'day' ? '%Y-%m-%d' : '%Y-%m', date: '$date', timezone: 'UTC' } },
        type: '$type',
      },
      total: { $sum: '$amount' },
    },
  },
];

async function getAnalytics(userId, from, to) {
  const days = daysBetween(from, to);
  const prev = previousRange(from, to);
  const granularity = granularityFor(days);

  const [[current], [previous]] = await Promise.all([
    Transaction.aggregate([match(userId, from, to), { $facet: { totals: byType, categories: byCategory, trend: trendFor(granularity) } }]),
    Transaction.aggregate([match(userId, prev.from, prev.to), { $facet: { totals: byType, categories: byCategory } }]),
  ]);

  return buildAnalytics({
    range: { from, to },
    current: current || { totals: [], categories: [], trend: [] },
    previous: previous || { totals: [], categories: [] },
  });
}

module.exports = { getAnalytics };
