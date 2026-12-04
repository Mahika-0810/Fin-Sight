// Date-range presets for the Analytics page. All dates are 'YYYY-MM-DD' in UTC, matching the API.
const iso = (d) => d.toISOString().slice(0, 10);
const utc = (y, m, d) => new Date(Date.UTC(y, m, d));

export const PRESETS = [
  { id: 'this_month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: 'last_30', label: 'Last 30 days' },
  { id: 'last_90', label: 'Last 90 days' },
  { id: 'ytd', label: 'Year to date' },
  { id: 'custom', label: 'Custom' },
];

/** Returns { from, to } for a preset, relative to `now`. Custom is handled by the caller. */
export function presetRange(id, now = new Date()) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const today = utc(y, m, now.getUTCDate());
  switch (id) {
    case 'this_month': return { from: iso(utc(y, m, 1)), to: iso(today) };
    case 'last_month': return { from: iso(utc(y, m - 1, 1)), to: iso(utc(y, m, 0)) };
    case 'last_30': return { from: iso(utc(y, m, today.getUTCDate() - 29)), to: iso(today) };
    case 'last_90': return { from: iso(utc(y, m, today.getUTCDate() - 89)), to: iso(today) };
    case 'ytd': return { from: iso(utc(y, 0, 1)), to: iso(today) };
    default: return null;
  }
}

/** Returns an error message for an invalid custom range, or '' when fine. */
export function validateRange(from, to) {
  if (!from || !to) return 'Choose both a start and an end date';
  if (from > to) return 'The start date must not be after the end date';
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000 + 1;
  if (days > 3660) return 'Please choose a range of 10 years or less';
  return '';
}
