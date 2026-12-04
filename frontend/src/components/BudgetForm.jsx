import { useState } from 'react';
import FormField from './FormField.jsx';
import { createBudget, updateBudget } from '../services/budgetsApi.js';
import { parseApiError } from '../services/api.js';
import { EXPENSE_CATEGORIES } from '../utils/categories.js';

/** Create (no `budget`) or edit (limit only: month and category identify a budget). */
export default function BudgetForm({ month, budget, usedCategories = [], onSaved, onCancel }) {
  const editing = Boolean(budget);
  const available = EXPENSE_CATEGORIES.filter((c) => !usedCategories.includes(c));
  const [category, setCategory] = useState(budget?.category || available[0] || '');
  const [limit, setLimit] = useState(budget ? String(budget.limit) : '');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const n = Number(limit);
    const found = {};
    if (!limit || !Number.isFinite(n) || n <= 0) found.limit = 'Enter a limit greater than 0';
    else if (Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) found.limit = 'At most 2 decimal places';
    if (!category) found.category = 'Choose a category';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      if (editing) await updateBudget(budget.id, n);
      else await createBudget({ month, category, limit: n });
      onSaved();
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err);
      setErrors(fieldErrors);
      setFormError(message);
      setSaving(false);
    }
  };

  if (!editing && available.length === 0) {
    return <p className="text-sm text-slate-400">Every expense category already has a budget for this month.</p>;
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div>
        <label htmlFor="budget-category" className="mb-1.5 block text-sm font-medium text-slate-300">Category</label>
        <select
          id="budget-category" value={category} onChange={(e) => setCategory(e.target.value)} disabled={editing}
          className="w-full rounded-lg border border-white/10 bg-ink-900 px-3 py-2.5 text-sm text-white outline-none focus:border-accent disabled:opacity-60"
        >
          {(editing ? [budget.category] : available).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {errors.category && <p className="mt-1 text-xs text-danger">{errors.category}</p>}
      </div>
      <FormField label="Monthly limit" name="limit" type="number" value={limit} onChange={(e) => setLimit(e.target.value)} error={errors.limit} placeholder="e.g. 5000" />
      {formError && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-xs text-danger">{formError}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Cancel</button>
        <button type="submit" disabled={saving} className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-ink-950 hover:opacity-90 disabled:opacity-60">
          {saving ? 'Saving...' : editing ? 'Save limit' : 'Add budget'}
        </button>
      </div>
    </form>
  );
}
