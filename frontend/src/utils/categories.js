// Must match backend/utils/constants.js (the backend is the source of truth and re-validates).
export const EXPENSE_CATEGORIES = [
  'Rent', 'Groceries', 'Dining', 'Transport', 'Utilities', 'Entertainment',
  'Shopping', 'Health', 'Education', 'Travel', 'Insurance', 'Other',
];
export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investments', 'Gifts', 'Other'];

export const categoriesFor = (type) => (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES);
export const ALL_CATEGORIES = [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];
