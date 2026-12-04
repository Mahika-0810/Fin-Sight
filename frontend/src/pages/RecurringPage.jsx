import { useCallback, useEffect, useState } from 'react';
import { Pause, Pencil, Play, Plus, Repeat, Trash2 } from 'lucide-react';
import Card from '../components/Card.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import PageHeader from '../components/PageHeader.jsx';
import RecurringForm from '../components/RecurringForm.jsx';
import { parseApiError } from '../services/api.js';
import { deleteRecurring, listRecurring, updateRecurring } from '../services/recurringApi.js';
import { formatCurrency, formatDate } from '../utils/format.js';

const FREQ = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' };
const icon = 'rounded-md p-1.5 text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-40';

function statusOf(r) {
  if (!r.active) return 'Paused';
  if (!r.nextDate) return 'Ended';
  return `Next: ${formatDate(r.nextDate)}`;
}

export default function RecurringPage() {
  const [state, setState] = useState({ status: 'loading', rules: [], error: '' });
  const [modal, setModal] = useState(null); // { kind: 'form'|'delete', rule? }
  const [busyId, setBusyId] = useState(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => { setModal(null); setTick((n) => n + 1); }, []);

  useEffect(() => {
    const controller = new AbortController();
    listRecurring(controller.signal)
      .then((rules) => setState({ status: 'ready', rules, error: '' }))
      .catch((err) => { if (err.code !== 'ERR_CANCELED') setState((s) => ({ ...s, status: 'error', error: parseApiError(err).message })); });
    return () => controller.abort();
  }, [tick]);

  async function togglePause(rule) {
    setBusyId(rule._id);
    try {
      await updateRecurring(rule._id, { active: !rule.active });
      setTick((n) => n + 1);
    } catch (err) {
      setState((s) => ({ ...s, error: parseApiError(err).message }));
    } finally {
      setBusyId(null);
    }
  }

  const { status, rules, error } = state;
  return (
    <>
      <PageHeader title="Recurring" description="Rent, salary, subscriptions: set them once and they are added as normal transactions on their dates.">
        <button onClick={() => setModal({ kind: 'form' })} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-ink-950 hover:opacity-90">
          <Plus size={16} aria-hidden="true" /> Add recurring
        </button>
      </PageHeader>

      {error && <p role="alert" className="mb-4 text-sm text-danger">{error}</p>}
      <Card>
        {status === 'loading' && <p role="status" className="py-10 text-center text-sm text-slate-400">Loading...</p>}
        {status === 'ready' && rules.length === 0 && (
          <EmptyState icon={Repeat} title="No recurring transactions">Add rent, salary or a subscription and it will appear in your transactions automatically.</EmptyState>
        )}
        {status === 'ready' && rules.length > 0 && (
          <ul className="divide-y divide-white/5">
            {rules.map((r) => (
              <li key={r._id} className={`flex flex-wrap items-center justify-between gap-3 py-3 ${r.active && r.nextDate ? '' : 'opacity-60'}`}>
                <div>
                  <p className="text-sm font-medium text-white">{r.description || r.category}</p>
                  <p className="text-xs text-slate-500">{r.category} · {FREQ[r.frequency]} · {statusOf(r)}{r.endDate ? ` · ends ${formatDate(r.endDate)}` : ''}</p>
                </div>
                <div className="flex items-center gap-1">
                  <span className={`mr-2 text-sm font-semibold ${r.type === 'income' ? 'text-accent' : 'text-white'}`}>
                    {r.type === 'income' ? '+' : '-'}{formatCurrency(r.amount)}
                  </span>
                  <button className={icon} onClick={() => togglePause(r)} disabled={busyId === r._id} aria-label={r.active ? `Pause ${r.description || r.category}` : `Resume ${r.description || r.category}`}>
                    {r.active ? <Pause size={16} /> : <Play size={16} />}
                  </button>
                  <button className={icon} onClick={() => setModal({ kind: 'form', rule: r })} aria-label={`Edit ${r.description || r.category}`}><Pencil size={16} /></button>
                  <button className={icon} onClick={() => setModal({ kind: 'delete', rule: r })} aria-label={`Delete ${r.description || r.category}`}><Trash2 size={16} /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {modal?.kind === 'form' && (
        <Modal title={modal.rule ? 'Edit recurring' : 'Add recurring'} onClose={() => setModal(null)}>
          <RecurringForm rule={modal.rule} onSaved={refresh} onCancel={() => setModal(null)} />
        </Modal>
      )}
      {modal?.kind === 'delete' && (
        <ConfirmDialog title="Delete recurring rule" onCancel={() => setModal(null)} onConfirm={async () => { await deleteRecurring(modal.rule._id); refresh(); }}>
          Stop <strong>{modal.rule.description || modal.rule.category}</strong>? Transactions it already created stay in your history.
        </ConfirmDialog>
      )}
    </>
  );
}
