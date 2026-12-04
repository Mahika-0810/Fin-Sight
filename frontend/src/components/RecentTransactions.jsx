import { ArrowDownLeft, ArrowUpRight, Receipt } from 'lucide-react';
import EmptyState from './EmptyState.jsx';
import { formatCurrency, formatDate } from '../utils/format.js';

export default function RecentTransactions({ transactions }) {
  if (!transactions.length) {
    return <EmptyState icon={Receipt} title="No transactions yet">Add your first transaction to see it here.</EmptyState>;
  }
  return (
    <ul className="divide-y divide-white/5">
      {transactions.map((t) => {
        const isIncome = t.type === 'income';
        return (
          <li key={t._id} className="flex items-center gap-3 py-3">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${isIncome ? 'bg-accent/10 text-accent' : 'bg-violet-glow/10 text-violet-glow'}`}>
              {isIncome ? <ArrowDownLeft size={16} aria-hidden="true" /> : <ArrowUpRight size={16} aria-hidden="true" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{t.description}</p>
              <p className="text-xs text-slate-500">{t.category} &middot; {formatDate(t.date)}</p>
            </div>
            <span className={`text-sm font-semibold ${isIncome ? 'text-accent' : 'text-slate-200'}`}>
              {isIncome ? '+' : '-'}{formatCurrency(t.amount)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
