import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, PiggyBank, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import Card from '../components/Card.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatCard from '../components/StatCard.jsx';
import IncomeExpenseChart from '../components/IncomeExpenseChart.jsx';
import CategoryChart from '../components/CategoryChart.jsx';
import RecentTransactions from '../components/RecentTransactions.jsx';
import InsightsList from '../components/InsightsList.jsx';
import BudgetProgress from '../components/BudgetProgress.jsx';
import EmptyState from '../components/EmptyState.jsx';
import useDashboard from '../hooks/useDashboard.js';
import { formatCurrency, formatPercent } from '../utils/format.js';

const monthName = (key) => new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function LoadingGrid() {
  return (
    <div role="status" aria-label="Loading dashboard" className="animate-pulse space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="card h-32" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="card h-80 lg:col-span-3" />
        <div className="card h-80 lg:col-span-2" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [month, setMonth] = useState(null); // null = latest month with data
  const { status, data: d, error, reload } = useDashboard(month);

  if (status === 'loading') {
    return (<><PageHeader title="Dashboard" description="Loading your finances..." /><LoadingGrid /></>);
  }

  if (status === 'error' && !d) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Card>
          <div role="alert" className="py-10 text-center">
            <p className="text-sm text-danger">{error}</p>
            <button onClick={reload} className="mt-3 rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-200 hover:bg-white/5">Try again</button>
          </div>
        </Card>
      </>
    );
  }

  if (!d.hasData) {
    return (
      <>
        <PageHeader title="Dashboard" description="Your financial overview" />
        <Card>
          <EmptyState icon={LayoutDashboard} title="Nothing to show yet">
            Add your first transaction or import a CSV and your dashboard will fill in.
          </EmptyState>
          <div className="pb-6 text-center">
            <Link to="/transactions" className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-ink-950 hover:opacity-90">Go to Transactions</Link>
          </div>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Dashboard" description={`Your finances for ${monthName(d.month)}`}>
        {d.availableMonths.length > 1 && (
          <select
            aria-label="Month"
            value={month ?? d.month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-lg border border-white/10 bg-ink-800 px-3 py-2 text-sm text-white outline-none focus:border-accent"
          >
            {d.availableMonths.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
          </select>
        )}
      </PageHeader>

      {status === 'error' && (
        <p role="alert" className="mb-4 rounded-lg bg-danger/10 p-3 text-xs text-danger">
          Could not refresh: {error}. <button onClick={reload} className="underline">Retry</button>
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Income" value={formatCurrency(d.current.income)} icon={TrendingUp} change={d.changes.income} goodWhen="up" />
        <StatCard label="Expenses" value={formatCurrency(d.current.expenses)} icon={TrendingDown} change={d.changes.expenses} goodWhen="down" />
        <StatCard label="Balance" value={formatCurrency(d.allTime.balance)} icon={Wallet} hint="All-time income minus expenses" />
        <StatCard
          label="Savings rate"
          value={formatPercent(d.current.savingsRate)}
          icon={PiggyBank}
          hint={d.current.savings >= 0 ? `${formatCurrency(d.current.savings)} saved this month` : `${formatCurrency(-d.current.savings)} overspent this month`}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card title="Income vs expenses" subtitle="Last 6 months" className="lg:col-span-3">
          <IncomeExpenseChart data={d.series} />
        </Card>
        <Card title="Spending by category" subtitle={monthName(d.month)} className="lg:col-span-2">
          {d.categories.length ? <CategoryChart data={d.categories} /> : <EmptyState title="No expenses this month" />}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Recent transactions"><RecentTransactions transactions={d.recent} /></Card>
        <Card title="Budget utilization" subtitle={monthName(d.month)}><BudgetProgress items={d.budgets} /></Card>
        <Card title="Insights" subtitle="Calculated from your transactions"><InsightsList insights={d.insights} /></Card>
      </div>
    </>
  );
}
