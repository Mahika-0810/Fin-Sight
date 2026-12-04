'use strict';
process.env.NODE_ENV = 'test';
const { occurrenceDate, dueOccurrences } = require('../services/recurrence');

describe('occurrenceDate', () => {
  it('weekly steps by 7 days across month and year ends', () => {
    expect(occurrenceDate('2026-12-28', 'weekly', 0)).toBe('2026-12-28');
    expect(occurrenceDate('2026-12-28', 'weekly', 1)).toBe('2027-01-04');
  });
  it('monthly keeps the day and clamps short months without drifting', () => {
    const got = [0, 1, 2, 3].map((i) => occurrenceDate('2026-01-31', 'monthly', i));
    expect(got).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  });
  it('monthly uses Feb 29 in a leap year and rolls the year', () => {
    expect(occurrenceDate('2028-01-31', 'monthly', 1)).toBe('2028-02-29');
    expect(occurrenceDate('2026-11-15', 'monthly', 3)).toBe('2027-02-15');
  });
  it('yearly clamps Feb 29 to Feb 28 in non-leap years', () => {
    expect(occurrenceDate('2024-02-29', 'yearly', 1)).toBe('2025-02-28');
    expect(occurrenceDate('2024-02-29', 'yearly', 4)).toBe('2028-02-29');
  });
  it('rejects unknown frequencies', () => {
    expect(() => occurrenceDate('2026-01-01', 'daily', 1)).toThrow();
  });
});

describe('dueOccurrences', () => {
  const base = { start: '2026-09-15', frequency: 'monthly', index: 0 };
  it('returns every occurrence up to and including today', () => {
    const r = dueOccurrences({ ...base, today: '2026-12-15' });
    expect(r.dates).toEqual(['2026-09-15', '2026-10-15', '2026-11-15', '2026-12-15']);
    expect(r).toMatchObject({ nextIndex: 4, nextDate: '2027-01-15' });
  });
  it('returns nothing before the first date and does not advance', () => {
    const r = dueOccurrences({ ...base, today: '2026-09-14' });
    expect(r).toEqual({ dates: [], nextIndex: 0, nextDate: '2026-09-15' });
  });
  it('resumes from the stored index (idempotent catch-up)', () => {
    const r = dueOccurrences({ ...base, index: 2, today: '2026-11-30' });
    expect(r.dates).toEqual(['2026-11-15']);
    expect(dueOccurrences({ ...base, index: r.nextIndex, today: '2026-11-30' }).dates).toEqual([]);
  });
  it('stops at the end date and reports no next date', () => {
    const r = dueOccurrences({ ...base, endDate: '2026-10-20', today: '2026-12-31' });
    expect(r.dates).toEqual(['2026-09-15', '2026-10-15']);
    expect(r.nextDate).toBeNull();
  });
  it('an end date exactly on an occurrence includes it', () => {
    const r = dueOccurrences({ ...base, endDate: '2026-10-15', today: '2026-12-31' });
    expect(r.dates).toEqual(['2026-09-15', '2026-10-15']);
    expect(r.nextDate).toBeNull();
  });
  it('caps one run so a huge backlog cannot flood the database', () => {
    const r = dueOccurrences({ start: '2020-01-01', frequency: 'weekly', index: 0, today: '2026-12-01', limit: 100 });
    expect(r.dates).toHaveLength(100);
    expect(r.nextIndex).toBe(100);
  });
});
