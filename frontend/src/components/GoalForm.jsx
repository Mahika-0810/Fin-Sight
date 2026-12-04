import { useState } from 'react';
import FormField from './FormField.jsx';
import { createGoal, updateGoal } from '../services/budgetsApi.js';
import { parseApiError } from '../services/api.js';

/** Create (no `goal`) or edit. The saved amount is changed only through the add/withdraw dialog. */
export default function GoalForm({ goal, onSaved, onCancel }) {
  const editing = Boolean(goal);
  const [form, setForm] = useState({
    name: goal?.name || '',
    targetAmount: goal ? String(goal.targetAmount) : '',
    currentAmount: '',
    deadline: goal?.deadline ? goal.deadline.slice(0, 10) : '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const found = {};
    const target = Number(form.targetAmount);
    const current = form.currentAmount === '' ? 0 : Number(form.currentAmount);
    if (form.name.trim().length < 2) found.name = 'Name must be at least 2 characters';
    if (!form.targetAmount || !Number.isFinite(target) || target <= 0) found.targetAmount = 'Enter a target greater than 0';
    if (!editing && (!Number.isFinite(current) || current < 0)) found.currentAmount = 'Cannot be negative';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      if (editing) {
        await updateGoal(goal._id, { name: form.name.trim(), targetAmount: target, deadline: form.deadline || null });
      } else {
        await createGoal({
          name: form.name.trim(), targetAmount: target, currentAmount: current,
          ...(form.deadline && { deadline: form.deadline }),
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
      <FormField label="Goal name" name="name" value={form.name} onChange={onChange} error={errors.name} placeholder="e.g. Emergency fund" />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Target amount" name="targetAmount" type="number" value={form.targetAmount} onChange={onChange} error={errors.targetAmount} />
        {!editing && <FormField label="Already saved (optional)" name="currentAmount" type="number" value={form.currentAmount} onChange={onChange} error={errors.currentAmount} placeholder="0" />}
      </div>
      <FormField label="Deadline (optional)" name="deadline" type="date" value={form.deadline} onChange={onChange} error={errors.deadline} />
      {formError && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-xs text-danger">{formError}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Cancel</button>
        <button type="submit" disabled={saving} className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-ink-950 hover:opacity-90 disabled:opacity-60">
          {saving ? 'Saving...' : editing ? 'Save changes' : 'Create goal'}
        </button>
      </div>
    </form>
  );
}
