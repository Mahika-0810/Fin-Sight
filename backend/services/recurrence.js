'use strict';
/**
 * Pure date maths for recurring transactions (no database).
 *
 * Every occurrence date is computed from the START date and an index (0, 1, 2, ...), never by
 * stepping from the previous occurrence. That avoids drift: a rule starting on Jan 31 gives
 * Jan 31, Feb 28, Mar 31, Apr 30 ... (not 31, 28, 28, 28). Short months clamp to their last day.
 * All dates are 'YYYY-MM-DD' strings in UTC.
 */
const FREQUENCIES = ['weekly', 'monthly', 'yearly'];
const MAX_PER_RUN = 500; // safety cap when catching up on a long-running rule

const daysInMonth = (year, month1) => new Date(Date.UTC(year, month1, 0)).getUTCDate();
const pad = (n) => String(n).padStart(2, '0');

function occurrenceDate(start, frequency, index) {
  const [y, m, d] = start.split('-').map(Number);
  if (frequency === 'weekly') {
    return new Date(Date.UTC(y, m - 1, d + 7 * index)).toISOString().slice(0, 10);
  }
  if (frequency === 'monthly') {
    const total = (m - 1) + index;
    const year = y + Math.floor(total / 12);
    const month = (total % 12) + 1;
    return `${year}-${pad(month)}-${pad(Math.min(d, daysInMonth(year, month)))}`;
  }
  if (frequency === 'yearly') {
    const year = y + index;
    return `${year}-${pad(m)}-${pad(Math.min(d, daysInMonth(year, m)))}`;
  }
  throw new Error(`Unknown frequency: ${frequency}`);
}

/**
 * Occurrences that are due and not yet generated.
 * @param {{start, frequency, index, endDate?, today, limit?}} rule  `index` = how many were already generated
 * @returns {{dates: string[], nextIndex: number, nextDate: string|null}}
 *   nextDate is null when the rule has ended (the next occurrence would be after endDate).
 */
function dueOccurrences({ start, frequency, index, endDate, today, limit = MAX_PER_RUN }) {
  const dates = [];
  let i = index;
  while (dates.length < limit) {
    const date = occurrenceDate(start, frequency, i);
    if (date > today || (endDate && date > endDate)) break;
    dates.push(date);
    i += 1;
  }
  const next = occurrenceDate(start, frequency, i);
  return { dates, nextIndex: i, nextDate: endDate && next > endDate ? null : next };
}

module.exports = { FREQUENCIES, MAX_PER_RUN, occurrenceDate, dueOccurrences };
