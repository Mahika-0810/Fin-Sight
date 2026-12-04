'use strict';
const {
  createBudgetSchema, updateBudgetSchema, copyBudgetsSchema, createGoalSchema, updateGoalSchema, contributeSchema,
} = require('../validators/budgetSchemas');
const { summarizeBudgets, buildBudgets } = require('../services/dashboardService');

const bad = (schema, input) => {
  const r = schema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
};

describe('budget schemas', () => {
  const ok = { month: '2026-11', category: 'Dining', limit: 4000 };
  it('accepts a valid budget', () => expect(createBudgetSchema.safeParse(ok).success).toBe(true));
  it('rejects bad month, income category, zero or fractional-cent limit', () => {
    expect(bad(createBudgetSchema, { ...ok, month: '2026-13' })).toContain('month');
    expect(bad(createBudgetSchema, { ...ok, month: '11-2026' })).toContain('month');
    expect(bad(createBudgetSchema, { ...ok, category: 'Salary' })).toContain('category');
    expect(bad(createBudgetSchema, { ...ok, limit: 0 })).toContain('limit');
    expect(bad(createBudgetSchema, { ...ok, limit: 10.005 })).toContain('limit');
    expect(bad(createBudgetSchema, { ...ok, limit: '500' })).toContain('limit');
  });
  it('only lets the limit be updated', () => {
    const r = updateBudgetSchema.safeParse({ limit: 100, category: 'Rent', userId: 'x' });
    expect(r.data).toEqual({ limit: 100 });
    expect(updateBudgetSchema.safeParse({}).success).toBe(false);
  });
  it('copy needs two different valid months', () => {
    expect(copyBudgetsSchema.safeParse({ fromMonth: '2026-10', toMonth: '2026-11' }).success).toBe(true);
    expect(copyBudgetsSchema.safeParse({ fromMonth: '2026-11', toMonth: '2026-11' }).success).toBe(false);
    expect(bad(copyBudgetsSchema, { fromMonth: 'x', toMonth: '2026-11' })).toContain('fromMonth');
  });
});

describe('goal schemas', () => {
  it('creates with defaults', () => {
    const r = createGoalSchema.parse({ name: ' Laptop ', targetAmount: 80000 });
    expect(r).toMatchObject({ name: 'Laptop', currentAmount: 0 });
  });
  it('rejects bad names, targets, deadlines and negative savings', () => {
    expect(bad(createGoalSchema, { name: 'A', targetAmount: 100 })).toContain('name');
    expect(bad(createGoalSchema, { name: 'Trip', targetAmount: 0 })).toContain('targetAmount');
    expect(bad(createGoalSchema, { name: 'Trip', targetAmount: 5, deadline: '2026-02-30' })).toContain('deadline');
    expect(bad(createGoalSchema, { name: 'Trip', targetAmount: 5, currentAmount: -1 })).toContain('currentAmount');
  });
  it('lets an update clear the deadline with null', () => {
    expect(updateGoalSchema.parse({ deadline: null })).toEqual({ deadline: null });
    expect(updateGoalSchema.safeParse({}).success).toBe(false);
  });
  it('does not let an update touch the saved amount (use contribute)', () => {
    expect(updateGoalSchema.parse({ name: 'New', currentAmount: 999999 })).toEqual({ name: 'New' });
  });
  it('contribute accepts positive and negative, never zero or junk', () => {
    expect(contributeSchema.safeParse({ amount: 500 }).success).toBe(true);
    expect(contributeSchema.safeParse({ amount: -200.5 }).success).toBe(true);
    for (const amount of [0, 1.234, '5', null, 1e12]) expect(bad(contributeSchema, { amount })).toContain('amount');
  });
});

describe('summarizeBudgets', () => {
  const cats = [{ category: 'A', total: 50 }, { category: 'B', total: 90 }, { category: 'C', total: 150 }];
  const items = buildBudgets(['A', 'B', 'C', 'D'].map((c) => ({ _id: c, category: c, limit: 100 })), cats);

  it('totals limits, spend, remaining and counts by status', () => {
    expect(summarizeBudgets(items)).toEqual({
      totalLimit: 400, totalSpent: 290, remaining: 110, percent: 72.5, overCount: 1, warningCount: 1,
    });
  });
  it('handles no budgets', () => {
    expect(summarizeBudgets([])).toEqual({ totalLimit: 0, totalSpent: 0, remaining: 0, percent: 0, overCount: 0, warningCount: 0 });
  });
});
