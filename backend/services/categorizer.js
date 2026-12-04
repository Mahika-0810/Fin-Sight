'use strict';

/**
 * Rule-based transaction categorizer (Phase 5 baseline).
 * Phase 8 adds an ML classifier; this stays as the fallback and as a baseline
 * to compare the model against.
 *
 * Idea: each category has keywords. We count how many keywords appear in the
 * description and choose the category with the most hits.
 */
const EXPENSE_RULES = {
  Rent: ['rent', 'landlord', 'lease', 'maintenance charge'],
  Groceries: ['grocery', 'groceries', 'bigbasket', 'blinkit', 'zepto', 'dmart', 'supermarket', 'vegetable', 'milk', 'instamart', 'reliance fresh'],
  Dining: ['restaurant', 'cafe', 'coffee', 'swiggy', 'zomato', 'pizza', 'burger', 'dominos', 'mcdonald', 'starbucks', 'dinner', 'lunch', 'bakery'],
  Transport: ['uber', 'ola', 'rapido', 'metro', 'petrol', 'diesel', 'fuel', 'irctc', 'bus', 'taxi', 'parking', 'fastag', 'auto'],
  Utilities: ['electricity', 'water bill', 'gas bill', 'broadband', 'internet', 'wifi', 'jio', 'airtel', 'vodafone', 'recharge', 'mobile bill', 'utility'],
  Entertainment: ['netflix', 'hotstar', 'spotify', 'prime video', 'movie', 'cinema', 'pvr', 'inox', 'bookmyshow', 'game', 'youtube premium', 'concert'],
  Shopping: ['amazon', 'flipkart', 'myntra', 'ajio', 'nykaa', 'shopping', 'clothes', 'mall', 'electronics', 'meesho'],
  Health: ['pharmacy', 'apollo', 'medplus', 'doctor', 'hospital', 'clinic', 'medicine', 'diagnostic', 'dental', 'gym', 'pharmeasy', '1mg'],
  Education: ['school', 'tuition', 'college', 'university', 'udemy', 'coursera', 'course', 'exam', 'books', 'fees'],
  Travel: ['flight', 'airline', 'indigo', 'makemytrip', 'goibibo', 'hotel', 'airbnb', 'booking.com', 'resort', 'visa'],
  Insurance: ['insurance', 'lic', 'premium', 'policy'],
};

const INCOME_RULES = {
  Salary: ['salary', 'payroll', 'wages', 'stipend'],
  Freelance: ['freelance', 'invoice', 'client', 'consulting', 'contract payment'],
  Investments: ['dividend', 'interest', 'mutual fund', 'capital gain', 'redemption', 'fd maturity'],
  Gifts: ['gift', 'birthday', 'cashback', 'refund'],
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whole-word match so "ola" does not match "cola" and "lic" does not match "public". */
function containsKeyword(text, keyword) {
  return new RegExp(`(^|[^a-z0-9])${escapeRegex(keyword)}($|[^a-z0-9])`).test(text);
}

/**
 * @returns {{ category: string, confidence: number, source: 'rule', matched: boolean }}
 * confidence: 0.6 for one keyword hit, 0.8 for two, 0.9 for three or more; 0.3 when nothing matched.
 * These numbers are a simple heuristic, not a probability.
 */
function categorize(description, type = 'expense') {
  const text = String(description || '').toLowerCase();
  const rules = type === 'income' ? INCOME_RULES : EXPENSE_RULES;

  let best = null;
  let bestHits = 0;
  for (const [category, keywords] of Object.entries(rules)) {
    const hits = keywords.filter((k) => containsKeyword(text, k)).length;
    if (hits > bestHits) { best = category; bestHits = hits; }
  }

  if (!best) return { category: 'Other', confidence: 0.3, source: 'rule', matched: false };
  const confidence = bestHits >= 3 ? 0.9 : bestHits === 2 ? 0.8 : 0.6;
  return { category: best, confidence, source: 'rule', matched: true };
}

module.exports = { categorize, EXPENSE_RULES, INCOME_RULES };
