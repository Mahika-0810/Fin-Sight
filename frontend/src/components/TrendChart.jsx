import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART_COLORS } from './IncomeExpenseChart.jsx';
import { formatCompact, formatCurrency, formatMonthLabel } from '../utils/format.js';

const dayLabel = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Income vs expenses per day (short ranges) or per month (long ranges). */
export default function TrendChart({ data, granularity }) {
  const label = granularity === 'day' ? dayLabel : formatMonthLabel;
  // Thin out x-axis labels on dense daily charts so they do not overlap.
  const interval = granularity === 'day' ? Math.max(0, Math.ceil(data.length / 10) - 1) : 0;
  return (
    <div className="h-72 w-full" role="img" aria-label={`Income versus expenses by ${granularity}`}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#ffffff10" />
          <XAxis dataKey="bucket" tickFormatter={label} interval={interval} tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={formatCompact} tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} width={64} />
          <Tooltip
            cursor={{ fill: '#ffffff08' }}
            contentStyle={{ background: '#0b0f1a', border: '1px solid #ffffff1a', borderRadius: 8, fontSize: 12 }}
            labelFormatter={label}
            formatter={(v, name) => [formatCurrency(v), name]}
          />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
          <Bar dataKey="income" name="Income" fill={CHART_COLORS.income} radius={[4, 4, 0, 0]} maxBarSize={24} />
          <Bar dataKey="expenses" name="Expenses" fill={CHART_COLORS.expenses} radius={[4, 4, 0, 0]} maxBarSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
