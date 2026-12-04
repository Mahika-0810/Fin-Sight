'use strict';
const {
  buildDashboard, shiftMonth, monthRange, totalsFor, percentChange, buildSeries, buildBudgets,
} = require('../services/dashboardService');

// Small hand-checkable dataset
const monthlyRows = [
  { month: '2026-09', type: 'income', total: 1000 }, { month: '2026-09', type: 'expense', total: 400 },
  { month: '2026-10', type: 'income', total: 1000 }, { month: '2026-10', type: 'expense', total: 500 },
  { month: '2026-11', type: 'income', total: 1200 }, { month: '2026-11', type: 'expense', total: 600 },
];
const categoryRows = [
  { month: '2026-10', category: 'Dining', total: 100 }, { month: '2026-10', category: 'Rent', total: 400 },
  { month: '2026-11', category: 'Dining', total: 200 }, { month: '2026-11', category: 'Rent', total: 400 },
];
const budgets = [
  { _id: 'b1', category: 'Dining', limit: 150 },  // 200/150 -> over
  { _id: 'b2', category: 'Rent', limit: 450 },    // 400/450 = 88.9% -> warning
  { _id: 'b3', category: 'Health', limit: 100 },  // 0 -> ok
];
const base = { monthlyRows, categoryRows, budgets, recent: [], today: new Date('2026-12-20T00:00:00Z') };

describe('month helpers', () => {
  it('shifts across year boundaries', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-03', -5)).toBe('2025-10');
  });
  it('gives a half-open UTC range', () => {
    const { start, end } = monthRange('2026-02');
    expect(start.toISOString()).toBe('2026-02-01T00:00:00.000Z');
    expect(end.toISOString()).toBe('2026-03-01T00:00:00.000Z');
  });
});

describe('totals', () => {
  it('computes income, expenses, balance and savings rate', () => {
    expect(totalsFor(monthlyRows, (r) => r.month === '2026-11')).toEqual({
      income: 1200, expenses: 600, balance: 600, savings: 600, savingsRate: 50,
    });
  });
  it('is safe with no income and with no data', () => {
    expect(totalsFor([{ month: 'x', type: 'expense', total: 10 }]).savingsRate).toBe(0);
    expect(totalsFor([]).balance).toBe(0);
  });
  it('shows a negative savings rate when overspending', () => {
    expect(totalsFor([{ type: 'income', total: 100 }, { type: 'expense', total: 150 }]).savingsRate).toBe(-50);
  });
  it('avoids floating point artefacts', () => {
    expect(totalsFor([{ type: 'income', total: 0.1 }, { type: 'income', total: 0.2 }]).income).toBe(0.3);
  });
});

describe('percentChange', () => {
  it('is null without a positive baseline', () => {
    expect(percentChange(10, 0)).toBeNull();
    expect(percentChange(10, undefined)).toBeNull();
  });
  it('computes increases and decreases', () => {
    expect(percentChange(120, 100)).toBe(20);
    expect(percentChange(50, 100)).toBe(-50);
  });
});

describe('series', () => {
  it('returns 6 months ending at the selected month, zero-filled', () => {
    const s = buildSeries(monthlyRows, '2026-11');
    expect(s.map((x) => x.month)).toEqual(['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
    expect(s[0]).toEqual({ month: '2026-06', income: 0, expenses: 0 });
    expect(s[5]).toEqual({ month: '2026-11', income: 1200, expenses: 600 });
  });
});

describe('budgets', () => {
  it('classifies ok / warning / over at the right thresholds', () => {
    const cats = [{ category: 'A', total: 79 }, { category: 'B', total: 80 }, { category: 'C', total: 100 }, { category: 'D', total: 101 }];
    const b = buildBudgets(['A', 'B', 'C', 'D'].map((c) => ({ _id: c, category: c, limit: 100 })), cats);
    expect(b.map((x) => x.status)).toEqual(['ok', 'warning', 'warning', 'over']);
  });
  it('treats a zero limit safely', () => {
    expect(buildBudgets([{ _id: 'z', category: 'X', limit: 0 }], [{ category: 'X', total: 5 }])[0].percent).toBe(0);
  });
});

describe('buildDashboard', () => {
  it('defaults to the latest month with data', () => {
    const d = buildDashboard({ ...base, month: null });
    expect(d.month).toBe('2026-11');
    expect(d.availableMonths).toEqual(['2026-11', '2026-10', '2026-09']);
  });
  it('compares with the previous month', () => {
    const d = buildDashboard({ ...base, month: '2026-11' });
    expect(d.current.income).toBe(1200);
    expect(d.changes).toEqual({ income: 20, expenses: 20 });
  });
  it('can show an older month, with its own previous month', () => {
    const d = buildDashboard({ ...base, month: '2026-10' });
    expect(d.current.expenses).toBe(500);
    expect(d.changes.expenses).toBe(25); // 400 -> 500
  });
  it('ranks categories with shares summing to ~100', () => {
    const d = buildDashboard({ ...base, month: '2026-11' });
    expect(d.categories.map((c) => c.category)).toEqual(['Rent', 'Dining']);
    expect(d.categories.reduce((s, c) => s + c.share, 0)).toBeGreaterThan(99.9);
  });
  it('all-time totals ignore the selected month', () => {
    expect(buildDashboard({ ...base, month: '2026-09' }).allTime).toMatchObject({ income: 3200, expenses: 1500, balance: 1700 });
  });
  it('handles a brand new user gracefully', () => {
    const d = buildDashboard({ monthlyRows: [], categoryRows: [], budgets: [], recent: [], month: null, today: new Date('2026-11-15T00:00:00Z') });
    expect(d).toMatchObject({ hasData: false, month: '2026-11', insights: [], categories: [] });
    expect(d.series).toHaveLength(6);
    expect(d.allTime.balance).toBe(0);
  });
});

describe('insights', () => {
  const titles = (d) => d.insights.map((i) => i.title);

  it('flags over-budget categories as facts', () => {
    const d = buildDashboard({ ...base, month: '2026-11' });
    const over = d.insights.find((i) => i.id === 'budget-over-Dining');
    expect(over.isEstimate).toBe(false);
    expect(over.body).toMatch(/133%/);
  });

  it('reports rising categories against last month', () => {
    const d = buildDashboard({ ...base, month: '2026-11' });
    expect(titles(d)).toContain('Dining spending is up 100%');
  });

  it('labels what-if scenarios as estimates', () => {
    const d = buildDashboard({ ...base, month: '2026-11' });
    const w = d.insights.find((i) => i.id === 'what-if');
    expect(w.isEstimate).toBe(true);
    expect(w.title).toMatch(/Dining by 10%/);
    expect(w.title).toMatch(/20/); // 10% of 200
  });

  it('projects budget pace only for the current month, after day 5, and labels it an estimate', () => {
    const rows = [{ month: '2026-11', type: 'income', total: 5000 }, { month: '2026-11', type: 'expense', total: 500 }];
    const cats = [{ month: '2026-11', category: 'Dining', total: 500 }];
    const args = { monthlyRows: rows, categoryRows: cats, budgets: [{ _id: 'b', category: 'Dining', limit: 1000 }], recent: [], month: '2026-11' };

    const midMonth = buildDashboard({ ...args, today: new Date('2026-11-10T00:00:00Z') }); // 500/10*30 = 1500 > 1000
    const pace = midMonth.insights.find((i) => i.id === 'budget-pace-Dining');
    expect(pace.isEstimate).toBe(true);
    expect(pace.body).toMatch(/estimate/);

    expect(buildDashboard({ ...args, today: new Date('2026-11-03T00:00:00Z') }).insights.find((i) => i.id === 'budget-pace-Dining')).toBeUndefined();
    expect(buildDashboard({ ...args, today: new Date('2026-12-10T00:00:00Z') }).insights.find((i) => i.id === 'budget-pace-Dining')).toBeUndefined();
  });

  it('does not project pace for a category already over budget (that is a fact, not a forecast)', () => {
    const d = buildDashboard({ ...base, month: '2026-11', today: new Date('2026-11-10T00:00:00Z') });
    expect(d.insights.find((i) => i.id === 'budget-pace-Dining')).toBeUndefined();
  });

  it('says so when spending exceeds income', () => {
    const d = buildDashboard({
      monthlyRows: [{ month: '2026-11', type: 'income', total: 100 }, { month: '2026-11', type: 'expense', total: 300 }],
      categoryRows: [], budgets: [], recent: [], month: null, today: new Date('2026-12-01T00:00:00Z'),
    });
    expect(titles(d)).toContain('You spent more than you earned this month');
  });

  it('returns at most 6 insights', () => {
    expect(buildDashboard({ ...base, month: '2026-11' }).insights.length).toBeLessThan(7);
  });
});
