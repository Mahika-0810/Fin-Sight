import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCompact, formatCurrency, formatMonthLabel } from '../utils/format.js';

export const CHART_COLORS = { income: '#4fd1a5', expenses: '#7c6cf0' };

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-white/10 bg-ink-950 px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-medium text-white">{formatMonthLabel(label)}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-slate-300">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <span className="font-medium text-white">{formatCurrency(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

export default function IncomeExpenseChart({ data }) {
  return (
    <div className="h-72 w-full" role="img" aria-label="Monthly income versus expenses bar chart">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 4, right: 4, left: -8, bottom: 0 }} barGap={4}>
          <CartesianGrid vertical={false} stroke="#ffffff10" />
          <XAxis dataKey="month" tickFormatter={formatMonthLabel} tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={formatCompact} tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} width={64} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: '#ffffff08' }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
          <Bar dataKey="income" name="Income" fill={CHART_COLORS.income} radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Bar dataKey="expenses" name="Expenses" fill={CHART_COLORS.expenses} radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
