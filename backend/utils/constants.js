'use strict';

/**
 * Category lists are shared by validation (models), CSV import, and later the ML model,
 * whose classifier predicts exactly these labels. Keep them in one place.
 */
const EXPENSE_CATEGORIES = [
  'Rent', 'Groceries', 'Dining', 'Transport', 'Utilities', 'Entertainment',
  'Shopping', 'Health', 'Education', 'Travel', 'Insurance', 'Other',
];
const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investments', 'Gifts', 'Other'];

const TRANSACTION_TYPES = ['income', 'expense'];
const CATEGORY_SOURCES = ['user', 'rule']; // who assigned the category


const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/; // "YYYY-MM"

const USER_ROLES = ['user', 'admin'];

module.exports = {
  USER_ROLES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TRANSACTION_TYPES,
  CATEGORY_SOURCES,
  MONTH_REGEX,
};
