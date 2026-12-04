import { CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import { formatCurrency, formatDate } from '../utils/format.js';

const DAY = 86400000;

export default function GoalCard({ goal, onContribute, onEdit, onDelete }) {
  const percent = Math.round(goal.progressPercent ?? 0);
  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
  const deadline = goal.deadline ? new Date(goal.deadline) : null;
  const daysLeft = deadline ? Math.ceil((deadline.getTime() - Date.now()) / DAY) : null;

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 truncate font-semibold text-white">
            {goal.name}
            {goal.isCompleted && <CheckCircle2 size={16} className="shrink-0 text-accent" aria-label="Goal reached" />}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            {goal.isCompleted ? 'Goal reached' : `${formatCurrency(remaining)} to go`}
            {deadline && !goal.isCompleted && (
              <> &middot; {daysLeft >= 0 ? `${daysLeft} days left (${formatDate(goal.deadline)})` : <span className="text-danger">deadline passed ({formatDate(goal.deadline)})</span>}</>
            )}
          </p>
        </div>
        <div className="flex shrink-0">
          <button onClick={onEdit} className="rounded-md p-1.5 text-slate-400 hover:bg-white/5 hover:text-white" aria-label={`Edit ${goal.name}`}><Pencil size={15} /></button>
          <button onClick={onDelete} className="rounded-md p-1.5 text-slate-400 hover:bg-danger/10 hover:text-danger" aria-label={`Delete ${goal.name}`}><Trash2 size={15} /></button>
        </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between text-sm">
        <span className="font-medium text-white">{formatCurrency(goal.currentAmount)}</span>
        <span className="text-xs text-slate-500">of {formatCurrency(goal.targetAmount)}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-700" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${goal.name} progress`}>
        <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${Math.min(percent, 100)}%` }} />
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-xs text-slate-400">{percent}% saved</span>
        <button onClick={onContribute} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/5">Add / withdraw</button>
      </div>
    </div>
  );
}
