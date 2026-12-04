import { useState } from 'react';
import FormField from './FormField.jsx';
import { createRecurring, updateRecurring } from '../services/recurringApi.js';
import { parseApiError } from '../services/api.js';
import { categoriesFor } from '../utils/categories.js';

const select = 'w-full rounded-lg border border-white/10 bg-ink-900 px-3 py-2.5 text-sm text-white outline-none focus:border-accent disabled:opacity-60';
const todayIso = () => new Date().toISOString().slice(0, 10);

/**
 * Create (no `rule`) or edit. Editing changes future occurrences only: type, frequency and start
 * date are fixed once a rule exists (they define which occurrences were already generated).
 */
export default function RecurringForm({ rule, onSaved, onCancel }) {
  const editing = Boolean(rule);
  const [form, setForm] = useState({
    type: rule?.type || 'expense',
    amount: rule ? String(rule.amount) : '',
    category: rule?.category || categoriesFor('expense')[0],
    description: rule?.description || '',
    frequency: rule?.frequency || 'monthly',
    startDate: rule ? rule.startDate.slice(0, 10) : todayIso(),
    endDate: rule?.endDate ? rule.endDate.slice(0, 10) : '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const onChange = (e) => set({ [e.target.name]: e.target.value });
  const onType = (type) => set({ type, category: categoriesFor(type)[0] });

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const amount = Number(form.amount);
    const found = {};
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) found.amount = 'Enter an amount greater than 0';
    else if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) found.amount = 'At most 2 decimal places';
    if (!form.startDate) found.startDate = 'Choose a start date';
    if (form.endDate && form.startDate && form.endDate < form.startDate) found.endDate = 'End date must not be before the start date';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      if (editing) {
        await updateRecurring(rule._id, { amount, category: form.category, description: form.description, endDate: form.endDate || null });
      } else {
        await createRecurring({
          type: form.type, amount, category: form.category, description: form.description,
          frequency: form.frequency, startDate: form.startDate, ...(form.endDate && { endDate: form.endDate }),
        });
      }
      onSaved();
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err);
      setErrors(fieldErrors);
      setFormError(message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="rec-type" className="mb-1.5 block text-sm font-medium text-slate-300">Type</label>
          <select id="rec-type" value={form.type} disabled={editing} onChange={(e) => onType(e.target.value)} className={select}>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </div>
        <div>
          <label htmlFor="rec-frequency" className="mb-1.5 block text-sm font-medium text-slate-300">Repeats</label>
          <select id="rec-frequency" name="frequency" value={form.frequency} disabled={editing} onChange={onChange} className={select}>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>
      </div>
      <FormField label="Amount" name="amount" type="number" value={form.amount} onChange={onChange} error={errors.amount} placeholder="e.g. 18000" />
      <div>
        <label htmlFor="rec-category" className="mb-1.5 block text-sm font-medium text-slate-300">Category</label>
        <select id="rec-category" name="category" value={form.category} onChange={onChange} className={select}>
          {categoriesFor(form.type).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {errors.category && <p className="mt-1 text-xs text-danger">{errors.category}</p>}
      </div>
      <FormField label="Description" name="description" value={form.description} onChange={onChange} error={errors.description} placeholder="e.g. House rent" />
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Starts on" name="startDate" type="date" value={form.startDate} onChange={editing ? () => {} : onChange} error={errors.startDate} />
        <FormField label="Ends on (optional)" name="endDate" type="date" value={form.endDate} onChange={onChange} error={errors.endDate} />
      </div>
      {!editing && <p className="text-xs text-slate-500">If the start date is in the past, transactions for the dates since then are created right away.</p>}
      {formError && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-xs text-danger">{formError}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Cancel</button>
        <button type="submit" disabled={saving} className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-ink-950 hover:opacity-90 disabled:opacity-60">
          {saving ? 'Saving...' : editing ? 'Save changes' : 'Add recurring'}
        </button>
      </div>
    </form>
  );
}
