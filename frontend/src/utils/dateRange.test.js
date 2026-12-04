import test from 'node:test';
import assert from 'node:assert/strict';
import { presetRange, validateRange } from './dateRange.js';

const now = new Date('2026-12-02T10:00:00Z');

test('presets', () => {
  assert.deepEqual(presetRange('this_month', now), { from: '2026-12-01', to: '2026-12-02' });
  assert.deepEqual(presetRange('last_month', now), { from: '2026-11-01', to: '2026-11-30' });
  assert.deepEqual(presetRange('last_30', now), { from: '2026-11-03', to: '2026-12-02' });
  assert.deepEqual(presetRange('ytd', now), { from: '2026-01-01', to: '2026-12-02' });
  assert.equal(presetRange('custom', now), null);
});

test('last month works across a year boundary', () => {
  assert.deepEqual(presetRange('last_month', new Date('2026-01-15T00:00:00Z')), { from: '2025-12-01', to: '2025-12-31' });
});

test('validateRange', () => {
  assert.equal(validateRange('2026-11-01', '2026-11-30'), '');
  assert.match(validateRange('', '2026-11-30'), /both/);
  assert.match(validateRange('2026-12-01', '2026-11-30'), /not be after/);
  assert.match(validateRange('2000-01-01', '2026-11-30'), /10 years/);
});
