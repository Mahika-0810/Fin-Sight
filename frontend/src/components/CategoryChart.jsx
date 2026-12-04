import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatCurrency, formatPercent } from '../utils/format.js';

// Distinct hues that stay readable on the dark background.
const PALETTE = ['#4fd1a5', '#7c6cf0', '#f5b84b', '#5aa9f0', '#f26b7a', '#c084fc', '#94a3b8', '#2dd4bf'];
export const colorFor = (i) => PALETTE[i % PALETTE.length];

export default function CategoryChart({ data }) {
  const total = data.reduce((s, d) => s + d.total, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative h-48 w-48 shrink-0" role="img" aria-label="Expense breakdown by category donut chart">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="total" nameKey="category" innerRadius={58} outerRadius={84} paddingAngle={2} stroke="none">
              {data.map((d, i) => <Cell key={d.category} fill={colorFor(i)} />)}
            </Pie>
            <Tooltip
              formatter={(v) => formatCurrency(v)}
              contentStyle={{ background: '#070b14', border: '1px solid #ffffff1a', borderRadius: 8, fontSize: 12 }}
              itemStyle={{ color: '#e2e8f0' }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-slate-400">Total</span>
          <span className="text-sm font-semibold text-white">{formatCurrency(total)}</span>
        </div>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {data.map((d, i) => (
          <li key={d.category} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: colorFor(i) }} />
              {d.category}
            </span>
            <span className="text-slate-400">
              {formatCurrency(d.total)} <span className="text-slate-500">({formatPercent(d.share, 0)})</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
