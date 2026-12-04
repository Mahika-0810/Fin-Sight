'use strict';
process.env.NODE_ENV = 'test';
const { categorizeMany, categorizeOne } = require('../services/smartCategorizer');

describe('smartCategorizer (keyword rules)', () => {
  it('uses a matching rule and does not ask for review', async () => {
    const r = await categorizeOne('Swiggy dinner', 'expense');
    expect(r.category).toBe('Dining');
    expect(r.source).toBe('rule');
    expect(r.needsReview).toBe(false);
  });
  it('falls back to Other and asks for review when nothing matches', async () => {
    const r = await categorizeOne('qwxz plmk', 'expense');
    expect(r.category).toBe('Other');
    expect(r.needsReview).toBe(true);
  });
  it('keeps results aligned with the input order', async () => {
    const out = await categorizeMany([{ description: 'monthly salary', type: 'income' }, { description: '', type: 'expense' }]);
    expect(out).toHaveLength(2);
    expect(out[0].category).toBe('Salary');
    expect(out[1].category).toBe('Other');
  });
});
