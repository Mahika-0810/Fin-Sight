import { useState } from 'react';
import FormField from './FormField.jsx';
import { createTransaction, suggestCategory, updateTransaction } from '../services/transactionsApi.js';
import { parseApiError } from '../services/api.js';
import { categoriesFor } from '../utils/categories.js';

const today = () => new Date().toISOString().slice(0, 10);
const AUTO = ''; // empty category = let the backend categorize

/** Used for both "add" (no `transaction` prop) and "edit". */
export default function TransactionForm({ transaction, onSaved, onCancel }) {
  const editing = Boolean(transaction);
  const [form, setForm] = useState({
    type: transaction?.type || 'expense',
    amount: transaction ? String(transaction.amount) : '',
    date: transaction ? transaction.date.slice(0, 10) : today(),
    description: transaction?.description || '',
    category: transaction?.category || AUTO,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [suggestion, setSuggestion] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const onChange = (e) => set({ [e.target.name]: e.target.value });

  const changeType = (type) => {
    // A category valid for expenses may be invalid for income, so reset it.
    set({ type, category: categoriesFor(type).includes(form.category) ? form.category : AUTO });
    setSuggestion(null);
  };

  // When the user leaves the description box and no category is chosen, show what we would pick.
  const onDescriptionBlur = async () => {
    if (form.category !== AUTO || form.description.trim().length < 3) return setSuggestion(null);
    try {
      setSuggestion(await suggestCategory(form.description.trim(), form.type));
    } catch {
      setSuggestion(null); // a suggestion is a nicety, never block the form on it
    }
  };

  const validate = () => {
    const found = {};
    const amount = Number(form.amount);
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) found.amount = 'Enter an amount greater than 0';
    else if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) found.amount = 'At most 2 decimal places';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) found.date = 'Choose a date';
    if (form.description.length > 200) found.description = 'At most 200 characters';
    return found;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;

    const payload = {
      type: form.type,
      amount: Number(form.amount),
      date: form.date,
      description: form.description.trim(),
      ...(form.category !== AUTO && { category: form.category }),
    };
    setSaving(true);
    try {
      const saved = editing ? await updateTransaction(transaction._id, payload) : await createTransaction(payload);
      onSaved(saved);
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err);
      setErrors(fieldErrors);
      setFormError(message);
    } finally {
      setSaving(false);
    }
  };

  const input = 'w-full rounded-lg border border-white/10 bg-ink-900 px-3 py-2.5 text-sm text-white outline-none focus:border-accent';

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-ink-900 p-1" role="group" aria-label="Transaction type">
        {['expense', 'income'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => changeType(t)}
            aria-pressed={form.type === t}
            className={`rounded-md py-2 text-sm font-medium capitalize transition-colors ${form.type === t ? 'bg-accent text-ink-950' : 'text-slate-400 hover:text-white'}`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Amount" name="amount" type="number" value={form.amount} onChange={onChange} error={errors.amount} placeholder="0.00" />
        <FormField label="Date" name="date" type="date" value={form.date} onChange={onChange} error={errors.date} />
      </div>

      <FormField label="Description" name="description" value={form.description} onChange={onChange} onBlur={onDescriptionBlur} error={errors.description} placeholder="e.g. Swiggy dinner" />

      <div>
        <label htmlFor="category" className="mb-1.5 block text-sm font-medium text-slate-300">Category</label>
        <select id="category" name="category" value={form.category} onChange={onChange} className={input}>
          <option value={AUTO}>Auto-detect from description</option>
          {categoriesFor(form.type).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {errors.category && <p className="mt-1 text-xs text-danger">{errors.category}</p>}
        {form.category === AUTO && suggestion && (
          <p className="mt-1.5 text-xs text-slate-400">
            Will be filed under <span className="font-medium text-accent">{suggestion.category}</span>
            {suggestion.needsReview ? ' (nothing matched: pick a category if this is wrong)' : ' (matched a keyword rule)'}
          </p>
        )}
      </div>

      {formError && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-xs text-danger">{formError}</p>}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Cancel</button>
        <button type="submit" disabled={saving} className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-ink-950 hover:opacity-90 disabled:opacity-60">
          {saving ? 'Saving...' : editing ? 'Save changes' : 'Add transaction'}
        </button>
      </div>
    </form>
  );
}
