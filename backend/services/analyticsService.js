'use strict';
/**
 * Pure analytics maths for a custom date range (no database, no Express).
 * analyticsQueries.js loads small aggregated rows; this file turns them into the response.
 *
 * Dates are 'YYYY-MM-DD' strings in UTC and ranges are inclusive on both ends.
 * The comparison period is the SAME NUMBER OF DAYS immediately before `from`
 * (e.g. 1-15 Nov is compared with 17-31 Oct), so the two sides are always like for like.
 */
const { round2, percentChange } = require('./dashboardService');

const DAY_MS = 86400000;
const MAX_RANGE_DAYS = 3660; // about ten years

const toMs = (d) => Date.parse(`${d}T00:00:00Z`);
const fromMs = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (d, n) => fromMs(toMs(d) + n * DAY_MS);
const daysBetween = (from, to) => Math.round((toMs(to) - toMs(from)) / DAY_MS) + 1; // inclusive

/** The previous period of equal length ending the day before `from`. */
function previousRange(from, to) {
  const days = daysBetween(from, to);
  const prevTo = addDays(from, -1);
  return { from: addDays(prevTo, -(days - 1)), to: prevTo, days };
}

/** Day buckets for short ranges, month buckets for long ones, so charts stay readable. */
const granularityFor = (days) => (days <= 62 ? 'day' : 'month');

/** Every bucket key from `from` to `to`, so days/months with no activity show as zero. */
function bucketKeys(from, to, granularity) {
  const keys = [];
  if (granularity === 'day') {
    for (let d = from; d <= to; d = addDays(d, 1)) keys.push(d);
    return keys;
  }
  let [y, m] = from.slice(0, 7).split('-').map(Number);
  const end = to.slice(0, 7);
  for (;;) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    keys.push(key);
    if (key >= end) break;
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return keys;
}

function totalsFrom(typeRows) {
  let income = 0;
  let expenses = 0;
  let count = 0;
  for (const r of typeRows) {
    if (r._id === 'income') income += r.total;
    else expenses += r.total;
    count += r.count || 0;
  }
  const balance = income - expenses;
  return {
    income: round2(income),
    expenses: round2(expenses),
    balance: round2(balance),
    savingsRate: income > 0 ? round2((balance / income) * 100) : 0,
    transactions: count,
  };
}

function buildSeries(trendRows, keys) {
  const map = new Map(keys.map((k) => [k, { income: 0, expenses: 0 }]));
  for (const r of trendRows) {
    const slot = map.get(r._id.bucket);
    if (!slot) continue;
    if (r._id.type === 'income') slot.income += r.total;
    else slot.expenses += r.total;
  }
  return keys.map((k) => {
    const s = map.get(k);
    return { bucket: k, income: round2(s.income), expenses: round2(s.expenses), net: round2(s.income - s.expenses) };
  });
}

function buildCategories(rows, prevRows, totalExpenses) {
  const prev = new Map(prevRows.map((r) => [r._id, r.total]));
  return rows
    .map((r) => ({
      category: r._id,
      total: round2(r.total),
      count: r.count,
      share: totalExpenses > 0 ? round2((r.total / totalExpenses) * 100) : 0,
      previousTotal: round2(prev.get(r._id) || 0),
      changePct: percentChange(r.total, prev.get(r._id) || 0), // null when there was nothing before
    }))
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));
}

/**
 * @param {{from, to}} range
 * @param {{totals, categories, trend}} current   aggregation rows for the range
 * @param {{totals, categories}} previous         aggregation rows for the comparison period
 */
function buildAnalytics({ range, current, previous }) {
  const prevRange = previousRange(range.from, range.to);
  const days = prevRange.days;
  const granularity = granularityFor(days);

  const totals = totalsFrom(current.totals);
  const prevTotals = totalsFrom(previous.totals);

  return {
    range: { from: range.from, to: range.to, days, granularity },
    previousRange: { from: prevRange.from, to: prevRange.to },
    totals: {
      ...totals,
      avgDailyExpense: round2(totals.expenses / days),
    },
    previousTotals: prevTotals,
    comparison: {
      incomeChangePct: percentChange(totals.income, prevTotals.income),
      expenseChangePct: percentChange(totals.expenses, prevTotals.expenses),
      balanceChange: round2(totals.balance - prevTotals.balance),
      // false when the comparison period has no data at all, so the UI can say so.
      hasPreviousData: prevTotals.transactions > 0,
    },
    categories: buildCategories(current.categories, previous.categories, totals.expenses),
    trend: buildSeries(current.trend, bucketKeys(range.from, range.to, granularity)),
  };
}

module.exports = {
  MAX_RANGE_DAYS, addDays, daysBetween, previousRange, granularityFor, bucketKeys,
  totalsFrom, buildSeries, buildCategories, buildAnalytics,
};
