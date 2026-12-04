'use strict';
process.env.NODE_ENV = 'test';
const a = require('../services/analyticsService');

describe('date helpers', () => {
  it('counts days inclusively and builds an equal-length previous range', () => {
    expect(a.daysBetween('2026-11-01', '2026-11-15')).toBe(15);
    expect(a.previousRange('2026-11-01', '2026-11-15')).toEqual({ from: '2026-10-17', to: '2026-10-31', days: 15 });
    expect(a.previousRange('2026-03-01', '2026-03-01')).toEqual({ from: '2026-02-28', to: '2026-02-28', days: 1 });
  });
  it('crosses year boundaries and leap days', () => {
    expect(a.addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(a.addDays('2024-02-28', 1)).toBe('2024-02-29');
  });
  it('uses day buckets up to 62 days and month buckets beyond', () => {
    expect(a.granularityFor(62)).toBe('day');
    expect(a.granularityFor(63)).toBe('month');
  });
  it('lists every bucket including empty ones', () => {
    expect(a.bucketKeys('2026-11-28', '2026-12-02', 'day')).toEqual(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
    expect(a.bucketKeys('2025-11-15', '2026-02-10', 'month')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });
});

describe('buildAnalytics', () => {
  const range = { from: '2026-11-01', to: '2026-11-10' };
  const current = {
    totals: [{ _id: 'income', total: 50000, count: 1 }, { _id: 'expense', total: 12000, count: 4 }],
    categories: [{ _id: 'Dining', total: 3000, count: 2 }, { _id: 'Rent', total: 9000, count: 1 }],
    trend: [
      { _id: { bucket: '2026-11-01', type: 'income' }, total: 50000 },
      { _id: { bucket: '2026-11-02', type: 'expense' }, total: 9000 },
      { _id: { bucket: '2026-11-05', type: 'expense' }, total: 3000 },
    ],
  };
  const previous = {
    totals: [{ _id: 'income', total: 40000, count: 1 }, { _id: 'expense', total: 8000, count: 3 }],
    categories: [{ _id: 'Dining', total: 2000, count: 2 }],
  };
  const out = a.buildAnalytics({ range, current, previous });

  it('computes totals, savings rate and average daily spend', () => {
    expect(out.totals).toMatchObject({ income: 50000, expenses: 12000, balance: 38000, savingsRate: 76, transactions: 5, avgDailyExpense: 1200 });
  });
  it('compares with the previous equal-length period', () => {
    expect(out.previousRange).toEqual({ from: '2026-10-22', to: '2026-10-31' });
    expect(out.comparison).toMatchObject({ incomeChangePct: 25, expenseChangePct: 50, balanceChange: 6000, hasPreviousData: true });
  });
  it('ranks categories with share and change, null change when nothing before', () => {
    expect(out.categories.map((c) => c.category)).toEqual(['Rent', 'Dining']);
    expect(out.categories[0]).toMatchObject({ share: 75, previousTotal: 0, changePct: null });
    expect(out.categories[1]).toMatchObject({ share: 25, previousTotal: 2000, changePct: 50 });
    expect(out.categories.reduce((s, c) => s + c.share, 0)).toBe(100);
  });
  it('zero-fills the trend', () => {
    expect(out.trend).toHaveLength(10);
    expect(out.trend[0]).toMatchObject({ bucket: '2026-11-01', income: 50000, expenses: 0, net: 50000 });
    expect(out.trend[2]).toMatchObject({ expenses: 0, net: 0 });
    expect(out.trend[4].expenses).toBe(3000);
  });
  it('handles an empty range without dividing by zero', () => {
    const empty = a.buildAnalytics({ range, current: { totals: [], categories: [], trend: [] }, previous: { totals: [], categories: [] } });
    expect(empty.totals).toMatchObject({ income: 0, expenses: 0, savingsRate: 0, avgDailyExpense: 0, transactions: 0 });
    expect(empty.comparison).toMatchObject({ incomeChangePct: null, expenseChangePct: null, hasPreviousData: false });
    expect(empty.categories).toEqual([]);
  });
  it('switches to month buckets for long ranges', () => {
    const long = a.buildAnalytics({ range: { from: '2026-01-01', to: '2026-06-30' }, current: { totals: [], categories: [], trend: [] }, previous: { totals: [], categories: [] } });
    expect(long.range.granularity).toBe('month');
    expect(long.trend.map((t) => t.bucket)).toEqual(['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06']);
  });
});
