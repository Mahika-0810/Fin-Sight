import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { formatPercent } from '../utils/format.js';

/**
 * change: percent vs previous period, or null if there is no baseline.
 * goodWhen: 'up' (income) or 'down' (expenses) decides which direction is green.
 */
export default function StatCard({ label, value, icon: Icon, change = null, goodWhen = 'up', hint, compareLabel = 'vs last month' }) {
  const hasChange = change !== null && Number.isFinite(change);
  const isUp = hasChange && change >= 0;
  const isGood = hasChange && (goodWhen === 'up' ? isUp : !isUp);

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-400">{label}</span>
        {Icon && (
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink-700 text-accent">
            <Icon size={18} aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-white">{value}</p>
      <div className="mt-2 flex items-center gap-1.5 text-xs">
        {hasChange ? (
          <>
            <span className={`inline-flex items-center gap-0.5 font-medium ${isGood ? 'text-accent' : 'text-danger'}`}>
              {isUp ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
              {formatPercent(Math.abs(change))}
            </span>
            <span className="text-slate-500">{compareLabel}</span>
          </>
        ) : (
          <span className="text-slate-500">{hint || 'No previous month to compare'}</span>
        )}
      </div>
    </div>
  );
}
