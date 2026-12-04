import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Copy, PiggyBank, Plus, Target } from 'lucide-react';
import BudgetForm from '../components/BudgetForm.jsx';
import BudgetProgress from '../components/BudgetProgress.jsx';
import Card from '../components/Card.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ContributeForm from '../components/ContributeForm.jsx';
import EmptyState from '../components/EmptyState.jsx';
import GoalCard from '../components/GoalCard.jsx';
import GoalForm from '../components/GoalForm.jsx';
import Modal from '../components/Modal.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { parseApiError } from '../services/api.js';
import { copyBudgets, deleteBudget, deleteGoal, listBudgets, listGoals } from '../services/budgetsApi.js';
import { formatCurrency } from '../utils/format.js';
import { currentMonth, monthLabel, shiftMonth } from '../utils/month.js';

const btn = 'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium';
const ghost = `${btn} border border-white/10 text-slate-200 hover:bg-white/5`;
const primary = `${btn} bg-accent font-semibold text-ink-950 hover:opacity-90`;

function Summary({ label, value, hint }) {
  return (
    <div className="card p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default function BudgetsPage() {
  const [month, setMonth] = useState(currentMonth());
  const [budgets, setBudgets] = useState({ status: 'loading', items: [], summary: null, error: '' });
  const [goals, setGoals] = useState({ status: 'loading', items: [], error: '' });
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState('');
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => { setModal(null); setTick((n) => n + 1); }, []);

  useEffect(() => {
    const c = new AbortController();
    setBudgets((b) => ({ ...b, status: b.items.length ? 'ready' : 'loading', error: '' }));
    listBudgets(month, c.signal)
      .then((r) => setBudgets({ status: 'ready', items: r.items, summary: r.summary, error: '' }))
      .catch((err) => { if (err.code !== 'ERR_CANCELED') setBudgets((b) => ({ ...b, status: 'error', error: parseApiError(err).message })); });
    return () => c.abort();
  }, [month, tick]);

  useEffect(() => {
    const c = new AbortController();
    listGoals(c.signal)
      .then((items) => setGoals({ status: 'ready', items, error: '' }))
      .catch((err) => { if (err.code !== 'ERR_CANCELED') setGoals((g) => ({ ...g, status: 'error', error: parseApiError(err).message })); });
    return () => c.abort();
  }, [tick]);

  const prevMonth = shiftMonth(month, -1);
  const doCopy = async () => {
    setNotice('');
    try {
      const r = await copyBudgets(prevMonth, month);
      setNotice(`Copied ${r.created} budget${r.created === 1 ? '' : 's'} from ${monthLabel(prevMonth)}${r.skipped ? ` (${r.skipped} already existed)` : ''}.`);
      reload();
    } catch (err) {
      setNotice(parseApiError(err).message);
    }
  };

  const { summary } = budgets;
  const used = budgets.items.map((b) => b.category);

  return (
    <>
      <PageHeader title="Budgets" description="Set monthly spending limits and track savings goals.">
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-ink-800 p-1">
          <button onClick={() => setMonth(shiftMonth(month, -1))} className="rounded-md p-1.5 text-slate-300 hover:bg-white/5" aria-label="Previous month"><ChevronLeft size={16} /></button>
          <span className="min-w-[8.5rem] text-center text-sm font-medium text-white" aria-live="polite">{monthLabel(month)}</span>
          <button onClick={() => setMonth(shiftMonth(month, 1))} className="rounded-md p-1.5 text-slate-300 hover:bg-white/5" aria-label="Next month"><ChevronRight size={16} /></button>
        </div>
      </PageHeader>

      {notice && <p role="status" className="mb-4 rounded-lg bg-accent/10 p-3 text-sm text-accent">{notice}</p>}

      {summary && summary.overCount > 0 && (
        <p role="alert" className="mb-4 flex items-center gap-2 rounded-lg bg-danger/10 p-3 text-sm text-danger">
          <AlertTriangle size={16} aria-hidden="true" /> {summary.overCount} budget{summary.overCount > 1 ? 's are' : ' is'} over the limit this month.
        </p>
      )}
      {summary && summary.overCount === 0 && summary.warningCount > 0 && (
        <p role="alert" className="mb-4 flex items-center gap-2 rounded-lg bg-warn/10 p-3 text-sm text-warn">
          <AlertTriangle size={16} aria-hidden="true" /> {summary.warningCount} budget{summary.warningCount > 1 ? 's are' : ' is'} close to the limit (80% or more used).
        </p>
      )}

      {summary && budgets.items.length > 0 && (
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <Summary label="Total budgeted" value={formatCurrency(summary.totalLimit)} />
          <Summary label="Spent on budgeted categories" value={formatCurrency(summary.totalSpent)} hint={`${Math.round(summary.percent)}% of total budget`} />
          <Summary label={summary.remaining >= 0 ? 'Remaining' : 'Over by'} value={formatCurrency(Math.abs(summary.remaining))} />
        </div>
      )}

      <Card
        title="Category budgets"
        subtitle={monthLabel(month)}
        action={
          <div className="flex gap-2">
            {budgets.items.length > 0 && <button onClick={doCopy} className={ghost} title={`Copy missing budgets from ${monthLabel(prevMonth)}`}><Copy size={15} aria-hidden="true" /> Copy last month</button>}
            <button onClick={() => setModal({ kind: 'budget' })} className={primary}><Plus size={15} aria-hidden="true" /> Add budget</button>
          </div>
        }
      >
        {budgets.status === 'loading' && <p role="status" className="py-10 text-center text-sm text-slate-400">Loading budgets...</p>}
        {budgets.status === 'error' && (
          <div role="alert" className="py-8 text-center">
            <p className="text-sm text-danger">{budgets.error}</p>
            <button onClick={reload} className={`${ghost} mt-3`}>Try again</button>
          </div>
        )}
        {budgets.status === 'ready' && budgets.items.length === 0 && (
          <>
            <EmptyState icon={PiggyBank} title={`No budgets for ${monthLabel(month)}`}>
              Set a limit for categories like Dining or Shopping and FinSight will track your spending against it.
            </EmptyState>
            <div className="flex justify-center pb-6">
              <button onClick={doCopy} className={ghost}><Copy size={15} aria-hidden="true" /> Copy from {monthLabel(prevMonth)}</button>
            </div>
          </>
        )}
        {budgets.status === 'ready' && budgets.items.length > 0 && (
          <BudgetProgress
            items={budgets.items}
            onEdit={(b) => setModal({ kind: 'budget', budget: b })}
            onDelete={(b) => setModal({ kind: 'deleteBudget', budget: b })}
          />
        )}
      </Card>

      <div className="mb-3 mt-8 flex items-end justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Savings goals</h2>
          <p className="text-xs text-slate-400">Money you are setting aside. Goals are not tied to a month.</p>
        </div>
        <button onClick={() => setModal({ kind: 'goal' })} className={primary}><Plus size={15} aria-hidden="true" /> New goal</button>
      </div>

      {goals.status === 'loading' && <p role="status" className="py-8 text-center text-sm text-slate-400">Loading goals...</p>}
      {goals.status === 'error' && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{goals.error}</p>}
      {goals.status === 'ready' && goals.items.length === 0 && (
        <Card><EmptyState icon={Target} title="No savings goals yet">Create a goal such as an emergency fund or a new laptop and track your progress.</EmptyState></Card>
      )}
      {goals.status === 'ready' && goals.items.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {goals.items.map((g) => (
            <GoalCard
              key={g._id}
              goal={g}
              onContribute={() => setModal({ kind: 'contribute', goal: g })}
              onEdit={() => setModal({ kind: 'goal', goal: g })}
              onDelete={() => setModal({ kind: 'deleteGoal', goal: g })}
            />
          ))}
        </div>
      )}

      {modal?.kind === 'budget' && (
        <Modal title={modal.budget ? `Edit ${modal.budget.category} budget` : `Add budget for ${monthLabel(month)}`} onClose={() => setModal(null)}>
          <BudgetForm month={month} budget={modal.budget} usedCategories={used} onSaved={reload} onCancel={() => setModal(null)} />
        </Modal>
      )}
      {modal?.kind === 'goal' && (
        <Modal title={modal.goal ? 'Edit savings goal' : 'New savings goal'} onClose={() => setModal(null)}>
          <GoalForm goal={modal.goal} onSaved={reload} onCancel={() => setModal(null)} />
        </Modal>
      )}
      {modal?.kind === 'contribute' && (
        <Modal title="Add or withdraw" onClose={() => setModal(null)}>
          <ContributeForm goal={modal.goal} onSaved={reload} onCancel={() => setModal(null)} />
        </Modal>
      )}
      {modal?.kind === 'deleteBudget' && (
        <ConfirmDialog title="Delete budget?" onCancel={() => setModal(null)} onConfirm={async () => { await deleteBudget(modal.budget.id); reload(); }}>
          The {modal.budget.category} budget for {monthLabel(month)} will be removed. Your transactions are not affected.
        </ConfirmDialog>
      )}
      {modal?.kind === 'deleteGoal' && (
        <ConfirmDialog title="Delete savings goal?" onCancel={() => setModal(null)} onConfirm={async () => { await deleteGoal(modal.goal._id); reload(); }}>
          "{modal.goal.name}" and its saved progress ({formatCurrency(modal.goal.currentAmount)}) will be removed from FinSight.
        </ConfirmDialog>
      )}
    </>
  );
}
