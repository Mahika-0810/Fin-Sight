import { useEffect, useMemo, useState } from 'react';
import { BarChart3, PiggyBank, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import Card from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatCard from '../components/StatCard.jsx';
import TrendChart from '../components/TrendChart.jsx';
import { getAnalytics } from '../services/analyticsApi.js';
import { parseApiError } from '../services/api.js';
import { PRESETS, presetRange, validateRange } from '../utils/dateRange.js';
import { formatCurrency, formatDate, formatPercent } from '../utils/format.js';

const field = 'rounded-lg border border-white/10 bg-ink-900 px-3 py-2 text-sm text-white outline-none focus:border-accent';

function CategoryRow({ c }) {
  const up = c.changePct !== null && c.changePct > 0;
  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-slate-200">{c.category}</span>
        <span className="flex items-center gap-3">
          {c.changePct !== null && (
            <span className={`text-xs ${up ? 'text-danger' : 'text-accent'}`} title={`Previous period: ${formatCurrency(c.previousTotal)}`}>
              {up ? '+' : '-'}{formatPercent(Math.abs(c.changePct))}
            </span>
          )}
          {c.changePct === null && <span className="text-xs text-slate-500">new</span>}
          <span className="font-medium text-white">{formatCurrency(c.total)}</span>
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-700" role="img" aria-label={`${c.category}: ${c.share}% of expenses`}>
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, c.share)}%` }} />
      </div>
      <p className="mt-1 text-xs text-slate-500">{formatPercent(c.share)} of expenses · {c.count} transaction{c.count === 1 ? '' : 's'}</p>
    </li>
  );
}

export default function AnalyticsPage() {
  const [preset, setPreset] = useState('last_30');
  const initial = useMemo(() => presetRange('last_30'), []);
  const [range, setRange] = useState(initial);       // the range actually requested
  const [custom, setCustom] = useState(initial);     // values in the custom inputs
  const [rangeError, setRangeError] = useState('');
  const [state, setState] = useState({ status: 'loading', data: null, error: '' });

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, status: 'loading', error: '' }));
    getAnalytics(range.from, range.to, controller.signal)
      .then((data) => setState({ status: 'ready', data, error: '' }))
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setState({ status: 'error', data: null, error: parseApiError(err).message });
      });
    return () => controller.abort();
  }, [range.from, range.to]);

  function choosePreset(id) {
    setPreset(id);
    setRangeError('');
    const r = presetRange(id);
    if (r) { setRange(r); setCustom(r); }
  }

  function applyCustom(next) {
    setCustom(next);
    const err = validateRange(next.from, next.to);
    setRangeError(err);
    if (!err) setRange(next);
  }

  const { status, data: d, error } = state;
  const t = d?.totals;
  const cmp = d?.comparison;
  const prevHint = d && cmp.hasPreviousData ? `vs ${formatDate(d.previousRange.from)} - ${formatDate(d.previousRange.to)}` : 'no earlier data to compare';

  return (
    <>
      <PageHeader title="Analytics" description="Compare any period with the one before it, and see where the money went." />

      <Card>
        <div className="flex flex-wrap items-end gap-3">
          <div role="group" aria-label="Date range presets" className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => choosePreset(p.id)}
                aria-pressed={preset === p.id}
                className={`rounded-lg px-3 py-1.5 text-sm ${preset === p.id ? 'bg-accent font-semibold text-ink-950' : 'border border-white/10 text-slate-300 hover:bg-white/5'}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" aria-label="From date" value={custom.from} max={custom.to || undefined} onChange={(e) => applyCustom({ ...custom, from: e.target.value })} className={field} />
              <span className="text-slate-500">to</span>
              <input type="date" aria-label="To date" value={custom.to} min={custom.from || undefined} onChange={(e) => applyCustom({ ...custom, to: e.target.value })} className={field} />
            </div>
          )}
        </div>
        {rangeError && <p role="alert" className="mt-2 text-sm text-danger">{rangeError}</p>}
        <p className="mt-3 text-xs text-slate-500">Showing {formatDate(range.from)} to {formatDate(range.to)}</p>
      </Card>

      {status === 'loading' && !d && <p role="status" className="py-12 text-center text-sm text-slate-400">Loading analytics...</p>}
      {status === 'error' && (
        <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{error}</p>
      )}

      {d && (
        <div className={`mt-4 space-y-4 ${status === 'loading' ? 'opacity-60' : ''}`}>
          {t.transactions === 0 ? (
            <Card><EmptyState icon={BarChart3} title="No transactions in this period">Pick another range, or add transactions for these dates.</EmptyState></Card>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Income" value={formatCurrency(t.income)} icon={TrendingUp} change={cmp.incomeChangePct} goodWhen="up" hint={prevHint} compareLabel="vs previous period" />
                <StatCard label="Expenses" value={formatCurrency(t.expenses)} icon={TrendingDown} change={cmp.expenseChangePct} goodWhen="down" hint={prevHint} compareLabel="vs previous period" />
                <StatCard label="Balance" value={formatCurrency(t.balance)} icon={Wallet} hint={cmp.hasPreviousData ? `${cmp.balanceChange >= 0 ? '+' : '-'}${formatCurrency(Math.abs(cmp.balanceChange))} vs previous` : prevHint} />
                <StatCard label="Savings rate" value={formatPercent(t.savingsRate)} icon={PiggyBank} hint={`Avg daily spend ${formatCurrency(t.avgDailyExpense)}`} />
              </div>

              <Card title={`Income and expenses by ${d.range.granularity}`}>
                <TrendChart data={d.trend} granularity={d.range.granularity} />
              </Card>

              <Card title="Spending by category" subtitle="Percent change compares each category with the previous period of the same length.">
                {d.categories.length === 0
                  ? <p className="py-6 text-center text-sm text-slate-400">No expenses in this period.</p>
                  : <ul className="divide-y divide-white/5">{d.categories.map((c) => <CategoryRow key={c.category} c={c} />)}</ul>}
              </Card>
            </>
          )}
        </div>
      )}
    </>
  );
}
