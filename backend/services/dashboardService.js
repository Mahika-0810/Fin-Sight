'use strict';

/**
 * Pure dashboard calculations: no database, no Express. The database layer
 * (dashboardQueries.js) fetches small aggregated rows and this file turns them into
 * the numbers the UI shows. Keeping it pure makes every formula easy to unit test.
 *
 * Input row shapes (produced by MongoDB aggregations):
 *   monthlyRows:  [{ month: '2026-11', type: 'income'|'expense', total: 1234.5 }]
 *   categoryRows: [{ month: '2026-11', category: 'Dining', total: 900 }]   (expenses only)
 *   budgets:      [{ _id, category, limit }]   for the selected month
 */
const SERIES_MONTHS = 6;
const DISCRETIONARY = ['Dining', 'Shopping', 'Entertainment', 'Travel'];

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const monthKeyOf = (date) => date.toISOString().slice(0, 7);

/** shiftMonth('2026-01', -1) -> '2025-12' */
function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return monthKeyOf(d);
}

/** Half-open date range [start, end) for a 'YYYY-MM' key, in UTC. */
function monthRange(key) {
  const [y, m] = key.split('-').map(Number);
  return { start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(y, m, 1)) };
}

const daysInMonth = (key) => {
  const { start, end } = monthRange(key);
  return Math.round((end - start) / 86400000);
};

function totalsFor(monthlyRows, predicate = () => true) {
  let income = 0;
  let expenses = 0;
  for (const r of monthlyRows) {
    if (!predicate(r)) continue;
    if (r.type === 'income') income += r.total;
    else expenses += r.total;
  }
  const balance = income - expenses;
  return {
    income: round2(income),
    expenses: round2(expenses),
    balance: round2(balance),
    savings: round2(balance),
    // Guard against divide-by-zero. Can be negative when spending exceeds income.
    savingsRate: income > 0 ? round2((balance / income) * 100) : 0,
  };
}

/** null when there is no previous value to compare with (avoids "infinite % growth"). */
const percentChange = (current, previous) => (previous > 0 ? round2(((current - previous) / previous) * 100) : null);

/** The last `count` months ending at `endKey`, with zeros for months that have no data. */
function buildSeries(monthlyRows, endKey, count = SERIES_MONTHS) {
  const out = [];
  for (let i = count - 1; i >= 0; i--) {
    const month = shiftMonth(endKey, -i);
    const t = totalsFor(monthlyRows, (r) => r.month === month);
    out.push({ month, income: t.income, expenses: t.expenses });
  }
  return out;
}

function buildCategories(categoryRows, month) {
  const rows = categoryRows.filter((r) => r.month === month);
  const sum = rows.reduce((s, r) => s + r.total, 0);
  return rows
    .map((r) => ({ category: r.category, total: round2(r.total), share: sum ? round2((r.total / sum) * 100) : 0 }))
    .sort((a, b) => b.total - a.total);
}

/** status: ok (<80%), warning (80-100%), over (>100%) */
function buildBudgets(budgets, categories) {
  const spent = new Map(categories.map((c) => [c.category, c.total]));
  return budgets.map((b) => {
    const used = spent.get(b.category) || 0;
    const percent = b.limit > 0 ? round2((used / b.limit) * 100) : 0;
    const status = percent > 100 ? 'over' : percent >= 80 ? 'warning' : 'ok';
    return { id: String(b._id), category: b.category, limit: b.limit, spent: used, percent, status };
  });
}

/** Totals and counts shown at the top of the Budgets page. Pure function. */
function summarizeBudgets(items) {
  const totalLimit = round2(items.reduce((s, b) => s + b.limit, 0));
  const totalSpent = round2(items.reduce((s, b) => s + b.spent, 0));
  return {
    totalLimit,
    totalSpent,
    remaining: round2(totalLimit - totalSpent),
    percent: totalLimit > 0 ? round2((totalSpent / totalLimit) * 100) : 0,
    overCount: items.filter((b) => b.status === 'over').length,
    warningCount: items.filter((b) => b.status === 'warning').length,
  };
}

/**
 * Plain-language insights. Everything here is calculated from the user's records.
 * Items flagged `isEstimate: true` are projections or what-if scenarios, not facts,
 * and the UI labels them as such.
 */
function buildInsights({ month, categories, prevCategories, current, budgets, today, currency }) {
  const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 });
  const insights = [];

  for (const b of budgets.filter((x) => x.status === 'over')) {
    insights.push({
      id: `budget-over-${b.category}`, tone: 'warn', isEstimate: false,
      title: `${b.category} is over budget`,
      body: `You have spent ${money.format(b.spent)} against a limit of ${money.format(b.limit)} (${Math.round(b.percent)}%).`,
    });
  }

  // Pace projection: only for the current, partly elapsed month, and only once there is a few days of data.
  const nowKey = monthKeyOf(today);
  const day = today.getUTCDate();
  if (month === nowKey && day >= 5) {
    const dim = daysInMonth(month);
    for (const b of budgets.filter((x) => x.status !== 'over' && x.spent > 0)) {
      const projected = (b.spent / day) * dim;
      if (projected > b.limit) {
        insights.push({
          id: `budget-pace-${b.category}`, tone: 'warn', isEstimate: true,
          title: `${b.category} may exceed its budget`,
          body: `${money.format(b.spent)} spent in ${day} days. At this pace you would reach about ${money.format(projected)} by month end (limit ${money.format(b.limit)}). This is a simple straight-line estimate.`,
        });
      }
    }
  }

  const prevMap = new Map(prevCategories.map((c) => [c.category, c.total]));
  const rising = categories
    .map((c) => ({ ...c, prev: prevMap.get(c.category) || 0 }))
    .filter((c) => c.prev > 0 && (c.total - c.prev) / c.prev > 0.15)
    .sort((a, b) => (b.total - b.prev) - (a.total - a.prev))[0];
  if (rising) {
    insights.push({
      id: 'rising', tone: 'warn', isEstimate: false,
      title: `${rising.category} spending is up ${Math.round(((rising.total - rising.prev) / rising.prev) * 100)}%`,
      body: `Compared with last month: ${money.format(rising.prev)} to ${money.format(rising.total)}.`,
    });
  }

  if (categories.length) {
    const top = categories[0];
    insights.push({
      id: 'top-category', tone: 'info', isEstimate: false,
      title: `${top.category} is your biggest expense`,
      body: `${money.format(top.total)} this month, ${Math.round(top.share)}% of all spending.`,
    });

    const flexible = categories.find((c) => DISCRETIONARY.includes(c.category));
    if (flexible && flexible.total > 0) {
      insights.push({
        id: 'what-if', tone: 'info', isEstimate: true,
        title: `Trimming ${flexible.category} by 10% would save about ${money.format(flexible.total * 0.1)}`,
        body: `A what-if calculation based on this month's ${flexible.category} spending of ${money.format(flexible.total)}.`,
      });
    }
  }

  if (current.income > 0) {
    insights.push({
      id: 'savings-rate', tone: current.savingsRate >= 20 ? 'good' : 'info', isEstimate: false,
      title: current.savings >= 0
        ? `You saved ${Math.round(current.savingsRate)}% of your income this month`
        : 'You spent more than you earned this month',
      body: current.savings >= 0
        ? `${money.format(current.savings)} left after expenses.`
        : `Expenses exceeded income by ${money.format(-current.savings)}.`,
    });
  }

  return insights.slice(0, 6);
}

/**
 * @param {object} p
 * @param {string|null} p.month selected 'YYYY-MM', or null to use the latest month with data
 */
function buildDashboard({ monthlyRows, categoryRows, budgets, recent, month, today = new Date(), currency = 'INR' }) {
  const months = [...new Set(monthlyRows.map((r) => r.month))].sort().reverse();
  const selected = month || months[0] || monthKeyOf(today);
  const prev = shiftMonth(selected, -1);

  const current = totalsFor(monthlyRows, (r) => r.month === selected);
  const previous = totalsFor(monthlyRows, (r) => r.month === prev);
  const categories = buildCategories(categoryRows, selected);
  const prevCategories = buildCategories(categoryRows, prev);
  const budgetItems = buildBudgets(budgets, categories);

  return {
    hasData: monthlyRows.length > 0,
    month: selected,
    availableMonths: months,
    allTime: totalsFor(monthlyRows),
    current,
    changes: {
      income: percentChange(current.income, previous.income),
      expenses: percentChange(current.expenses, previous.expenses),
    },
    series: buildSeries(monthlyRows, selected),
    categories,
    budgets: budgetItems,
    recent,
    insights: monthlyRows.length
      ? buildInsights({ month: selected, categories, prevCategories, current, budgets: budgetItems, today, currency })
      : [],
  };
}

module.exports = { buildDashboard, shiftMonth, monthRange, totalsFor, percentChange, buildSeries, buildBudgets, buildInsights, summarizeBudgets, round2 };
