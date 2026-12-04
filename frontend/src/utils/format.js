// Change these two constants to switch the app's currency/locale in one place.
const LOCALE = 'en-IN';
const CURRENCY = 'INR';

const currencyFmt = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  maximumFractionDigits: 0,
});

const compactFmt = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  notation: 'compact',
  maximumFractionDigits: 1,
});

export const formatCurrency = (n) => currencyFmt.format(Number.isFinite(n) ? n : 0);
export const formatCompact = (n) => compactFmt.format(Number.isFinite(n) ? n : 0);

export const formatPercent = (n, digits = 1) =>
  `${(Number.isFinite(n) ? n : 0).toFixed(digits)}%`;

export const formatDate = (iso) =>
  // Dates are stored as UTC midnight, so format in UTC or users west of UTC would see the previous day.
  new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export const formatMonthLabel = (key) => {
  // key is "YYYY-MM"
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(LOCALE, { month: 'short' });
};
