import { Pencil, PiggyBank, Trash2 } from 'lucide-react';
import EmptyState from './EmptyState.jsx';
import { formatCurrency } from '../utils/format.js';

const BAR = { ok: 'bg-accent', warning: 'bg-warn', over: 'bg-danger' };
const LABEL = { ok: 'On track', warning: 'Approaching limit', over: 'Over budget' };

/** onEdit / onDelete are optional: the dashboard shows a read-only list, the Budgets page passes them. */
export default function BudgetProgress({ items, onEdit, onDelete }) {
  if (!items.length) {
    return <EmptyState icon={PiggyBank} title="No budgets set">Create a budget to track spending limits.</EmptyState>;
  }
  return (
    <ul className="space-y-4">
      {items.map((b) => (
        <li key={b.id}>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="font-medium text-white">{b.category}</span>
            <span className="flex items-center gap-1 text-xs text-slate-400">
              {formatCurrency(b.spent)} / {formatCurrency(b.limit)}
              {onEdit && <button onClick={() => onEdit(b)} className="ml-1 rounded-md p-1.5 hover:bg-white/5 hover:text-white" aria-label={`Edit ${b.category} budget`}><Pencil size={14} /></button>}
              {onDelete && <button onClick={() => onDelete(b)} className="rounded-md p-1.5 hover:bg-danger/10 hover:text-danger" aria-label={`Delete ${b.category} budget`}><Trash2 size={14} /></button>}
            </span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-ink-700"
            role="progressbar"
            aria-valuenow={Math.round(b.percent)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${b.category} budget used`}
          >
            <div className={`h-full rounded-full transition-all duration-500 ${BAR[b.status]}`} style={{ width: `${Math.min(b.percent, 100)}%` }} />
          </div>
          <p className={`mt-1 text-xs ${b.status === 'ok' ? 'text-slate-500' : b.status === 'warning' ? 'text-warn' : 'text-danger'}`}>
            {Math.round(b.percent)}% used &middot; {LABEL[b.status]}
          </p>
        </li>
      ))}
    </ul>
  );
}
