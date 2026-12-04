import { useState } from 'react';
import FormField from './FormField.jsx';
import { contributeToGoal } from '../services/budgetsApi.js';
import { parseApiError } from '../services/api.js';
import { formatCurrency } from '../utils/format.js';

/** Add money to a goal, or withdraw some. The server refuses to withdraw more than is saved. */
export default function ContributeForm({ goal, onSaved, onCancel }) {
  const [mode, setMode] = useState('add');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const n = Number(amount);
    if (!amount || !Number.isFinite(n) || n <= 0) return setError('Enter an amount greater than 0');
    if (mode === 'withdraw' && n > goal.currentAmount) return setError(`You only have ${formatCurrency(goal.currentAmount)} saved`);
    setError('');

    setSaving(true);
    try {
      await contributeToGoal(goal._id, mode === 'add' ? n : -n);
      onSaved();
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err);
      setError(fieldErrors.amount || '');
      setFormError(fieldErrors.amount ? '' : message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <p className="text-sm text-slate-400">
        {goal.name}: {formatCurrency(goal.currentAmount)} saved of {formatCurrency(goal.targetAmount)}
      </p>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-ink-900 p-1" role="group" aria-label="Action">
        {[['add', 'Add money'], ['withdraw', 'Withdraw']].map(([key, label]) => (
          <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}
            className={`rounded-md py-2 text-sm font-medium transition-colors ${mode === key ? 'bg-accent text-ink-950' : 'text-slate-400 hover:text-white'}`}>
            {label}
          </button>
        ))}
      </div>
      <FormField label="Amount" name="amount" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} error={error} placeholder="0.00" />
      {formError && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-xs text-danger">{formError}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Cancel</button>
        <button type="submit" disabled={saving} className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-ink-950 hover:opacity-90 disabled:opacity-60">
          {saving ? 'Saving...' : mode === 'add' ? 'Add' : 'Withdraw'}
        </button>
      </div>
    </form>
  );
}
