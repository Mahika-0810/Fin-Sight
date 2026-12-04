'use strict';
const crypto = require('crypto');
const RecurringRule = require('../models/RecurringRule');
const Transaction = require('../models/Transaction');
const ApiError = require('../utils/ApiError');
const { dueOccurrences, occurrenceDate } = require('./recurrence');

const MAX_RULES_PER_USER = 50;
const toUtcDate = (s) => new Date(`${s}T00:00:00.000Z`);
const isoDay = (d) => d.toISOString().slice(0, 10);

/** Same unique index as CSV import: one transaction per (rule, date), even if two requests race. */
const hashFor = (ruleId, date) => crypto.createHash('sha256').update(`recurring:${ruleId}:${date}`).digest('hex');

async function listRules(userId) {
  return RecurringRule.find({ userId }).sort({ createdAt: -1 }).lean();
}

async function createRule(userId, data) {
  if ((await RecurringRule.countDocuments({ userId })) >= MAX_RULES_PER_USER) {
    throw ApiError.badRequest(`You can have at most ${MAX_RULES_PER_USER} recurring rules`);
  }
  const rule = await RecurringRule.create({
    userId,
    type: data.type,
    amount: data.amount,
    category: data.category,
    description: data.description,
    frequency: data.frequency,
    startDate: toUtcDate(data.startDate),
    ...(data.endDate && { endDate: toUtcDate(data.endDate) }),
    nextDate: toUtcDate(data.startDate), // first occurrence = the start date itself
  });
  await materializeDue(userId); // a rule starting today/in the past produces its transactions now
  return RecurringRule.findById(rule._id).lean();
}

async function findOwned(userId, id) {
  const rule = await RecurringRule.findOne({ _id: id, userId });
  if (!rule) throw ApiError.notFound('Recurring rule not found');
  return rule;
}

/**
 * Editable: amount, category, description, endDate, active. Changes apply to FUTURE occurrences;
 * transactions already generated are ordinary transactions and are left alone.
 */
async function updateRule(userId, id, patch) {
  const rule = await findOwned(userId, id);
  for (const key of ['amount', 'category', 'description']) if (patch[key] !== undefined) rule[key] = patch[key];
  if (patch.active !== undefined) rule.active = patch.active;
  if (patch.endDate !== undefined) {
    if (patch.endDate !== null && patch.endDate < isoDay(rule.startDate)) {
      throw ApiError.badRequest('End date must not be before the start date', { endDate: 'End date must not be before the start date' });
    }
    rule.endDate = patch.endDate === null ? undefined : toUtcDate(patch.endDate);
    // Re-open a rule that had ended if the end date was removed or pushed out.
    const next = occurrenceDate(isoDay(rule.startDate), rule.frequency, rule.occurrenceIndex);
    rule.nextDate = !rule.endDate || next <= isoDay(rule.endDate) ? toUtcDate(next) : undefined;
  }
  await rule.save(); // save() so the type-aware category validator runs
  await materializeDue(userId);
  return RecurringRule.findById(rule._id).lean();
}

async function deleteRule(userId, id) {
  const res = await RecurringRule.deleteOne({ _id: id, userId });
  if (!res.deletedCount) throw ApiError.notFound('Recurring rule not found');
  // Transactions already generated stay: they are real history.
}

/**
 * Turn every due occurrence into a real transaction. Safe to call as often as you like:
 *  - only rules with nextDate <= today are loaded (indexed query);
 *  - the unique importHash index makes inserting the same occurrence twice a no-op;
 *  - the rule is advanced with a compare-and-set on occurrenceIndex, so a racing request
 *    cannot advance it twice.
 * Returns how many transactions were created.
 */
async function materializeDue(userId, now = new Date()) {
  const today = isoDay(now);
  const rules = await RecurringRule.find({ userId, active: true, nextDate: { $lte: toUtcDate(today) } }).lean();
  let created = 0;

  for (const rule of rules) {
    const { dates, nextIndex, nextDate } = dueOccurrences({
      start: isoDay(rule.startDate),
      frequency: rule.frequency,
      index: rule.occurrenceIndex,
      endDate: rule.endDate ? isoDay(rule.endDate) : undefined,
      today,
    });
    if (!dates.length) continue;

    const docs = dates.map((date) => ({
      userId, type: rule.type, amount: rule.amount, category: rule.category, description: rule.description,
      date: toUtcDate(date), categorySource: 'user', recurringId: rule._id, importHash: hashFor(rule._id, date),
    }));
    try {
      const inserted = await Transaction.insertMany(docs, { ordered: false });
      created += inserted.length;
    } catch (err) {
      if (err.code !== 11000 && !err.writeErrors) throw err; // duplicates are expected under races
      created += err.result?.insertedCount ?? err.insertedDocs?.length ?? 0;
    }

    await RecurringRule.updateOne(
      { _id: rule._id, userId, occurrenceIndex: rule.occurrenceIndex },
      nextDate
        ? { $set: { occurrenceIndex: nextIndex, nextDate: toUtcDate(nextDate) } }
        : { $set: { occurrenceIndex: nextIndex }, $unset: { nextDate: '' } }
    );
  }
  return created;
}

module.exports = { listRules, createRule, updateRule, deleteRule, materializeDue, MAX_RULES_PER_USER };
