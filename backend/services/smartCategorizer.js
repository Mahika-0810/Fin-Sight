'use strict';
const { categorize: ruleCategorize } = require('./categorizer');

/**
 * Category suggestions come from the keyword rules in categorizer.js.
 * `source` is always "rule" and `needsReview` is true when no rule matched (category falls back
 * to "Other"), so the UI can ask the user to check it. Functions stay async so callers do not
 * change if a smarter categorizer is plugged in later.
 *
 * @returns {{category, confidence, source: 'rule', needsReview: boolean, alternatives: []}}
 */
function fromRule(rule) {
  return { category: rule.category, confidence: rule.confidence, source: 'rule', needsReview: !rule.matched, alternatives: [] };
}

async function categorizeMany(items) {
  return items.map((i) => fromRule(ruleCategorize(i.description, i.type)));
}

async function categorizeOne(description, type) {
  return (await categorizeMany([{ description, type }]))[0];
}

module.exports = { categorizeOne, categorizeMany };
