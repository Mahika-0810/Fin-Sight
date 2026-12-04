import test from 'node:test';
import assert from 'node:assert/strict';
import { currentMonth, monthLabel, shiftMonth } from './month.js';

test('shiftMonth crosses year boundaries both ways', () => {
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-03', 0), '2026-03');
});

test('monthLabel is timezone-safe', () => assert.match(monthLabel('2026-01'), /January 2026/));
test('currentMonth looks like YYYY-MM', () => assert.match(currentMonth(), /^\d{4}-\d{2}$/));
