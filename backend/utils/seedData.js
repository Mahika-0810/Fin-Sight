'use strict';

/**
 * DEMO DATA generator, used only by scripts/seed.js (never in production).
 * Deterministic: the same inputs always produce the same transactions.
 */
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EXPENSES = [
  { category: 'Rent', descriptions: ['Monthly rent'], base: 18000, fixedDay: 1 },
  { category: 'Groceries', descriptions: ['BigBasket order', 'Blinkit groceries', 'DMart supermarket'], base: 2200, count: 4 },
  { category: 'Dining', descriptions: ['Swiggy dinner', 'Zomato lunch', 'Starbucks coffee', 'Pizza night'], base: 900, count: 5 },
  { category: 'Transport', descriptions: ['Uber ride', 'Metro recharge', 'Petrol'], base: 350, count: 6 },
  { category: 'Utilities', descriptions: ['Electricity bill'], base: 2400, fixedDay: 8 },
  { category: 'Utilities', descriptions: ['Airtel broadband'], base: 999, fixedDay: 10 },
  { category: 'Entertainment', descriptions: ['Netflix subscription', 'Movie tickets PVR'], base: 700, count: 2 },
  { category: 'Shopping', descriptions: ['Amazon order', 'Myntra clothes', 'Flipkart electronics'], base: 2800, count: 2 },
  { category: 'Health', descriptions: ['Apollo pharmacy', 'Doctor consultation'], base: 800, count: 1 },
];

/**
 * @returns plain objects { type, amount, category, description, date: 'YYYY-MM-DD' }
 * Includes one deliberately unusual purchase in the latest month, so the anomaly
 * detector (Phase 9) has something real to find.
 */
function generateSeedTransactions(months = 6, today = new Date()) {
  const rand = mulberry32(2024);
  const out = [];
  const pad = (n) => String(n).padStart(2, '0');

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    // Never create future-dated rows in the current month.
    const lastDay = i === 0 ? Math.max(1, today.getUTCDate()) : 28;
    const iso = (day) => `${y}-${pad(m)}-${pad(Math.max(1, Math.min(day, lastDay)))}`;

    out.push({ type: 'income', category: 'Salary', description: 'Monthly salary', amount: 65000, date: iso(1) });
    if (rand() > 0.5) {
      out.push({ type: 'income', category: 'Freelance', description: 'Freelance invoice', amount: Math.round(6000 + rand() * 9000), date: iso(15) });
    }

    for (const t of EXPENSES) {
      const n = t.fixedDay ? 1 : t.count;
      for (let k = 0; k < n; k++) {
        const jitter = 0.7 + rand() * 0.6;
        const desc = t.descriptions[Math.floor(rand() * t.descriptions.length)];
        out.push({
          type: 'expense',
          category: t.category,
          description: desc,
          amount: Math.round(t.base * (t.fixedDay ? 1 : jitter)),
          date: iso(t.fixedDay || 2 + Math.floor(rand() * 26)),
        });
      }
    }
    if (i === 0) {
      out.push({ type: 'expense', category: 'Shopping', description: 'Amazon electronics - laptop', amount: 54999, date: iso(Math.min(12, lastDay)) });
    }
  }
  return out;
}

module.exports = { generateSeedTransactions };
