import { useCallback, useEffect, useState } from 'react';
import { ArrowDownUp, Download, FileUp, Pencil, Plus, Receipt, Repeat, Search, Trash2 } from 'lucide-react';
import Card from '../components/Card.jsx';
import CategorySourceTag from '../components/CategorySourceTag.jsx';
import CsvImportModal from '../components/CsvImportModal.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import TransactionForm from '../components/TransactionForm.jsx';
import useDebounce from '../hooks/useDebounce.js';
import { parseApiError } from '../services/api.js';
import { deleteTransaction, exportTransactions, listTransactions } from '../services/transactionsApi.js';
import { ALL_CATEGORIES } from '../utils/categories.js';
import { formatCurrency, formatDate } from '../utils/format.js';

const PAGE_SIZE = 10;
const INITIAL = { search: '', type: '', category: '', from: '', to: '', sort: 'date_desc' };
const field = 'rounded-lg border border-white/10 bg-ink-900 px-3 py-2 text-sm text-white outline-none focus:border-accent';

export default function TransactionsPage() {
  const [filters, setFilters] = useState(INITIAL);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], pagination: { page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 } });
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [modal, setModal] = useState(null); // null | {kind:'form', tx?} | {kind:'delete', tx} | {kind:'import'}
  const [actionError, setActionError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const debouncedSearch = useDebounce(filters.search);
  const refresh = useCallback(() => setReload((n) => n + 1), []);

  // Fetch whenever filters, page or the reload counter change. The AbortController cancels
  // an in-flight request when a newer one starts, so a slow old response cannot overwrite a newer one.
  useEffect(() => {
    const controller = new AbortController();
    setStatus((s) => (s === 'ready' ? s : 'loading'));
    listTransactions({ ...filters, search: debouncedSearch, page, limit: PAGE_SIZE }, controller.signal)
      .then((res) => { setData(res); setStatus('ready'); })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(parseApiError(err).message);
        setStatus('error');
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.type, filters.category, filters.from, filters.to, filters.sort, debouncedSearch, page, reload]);

  const setFilter = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const hasFilters = Object.entries(filters).some(([k, v]) => k !== 'sort' && v !== '');

  const onSaved = () => { setModal(null); refresh(); };

  const confirmDelete = async () => {
    setDeleting(true); setActionError('');
    try {
      await deleteTransaction(modal.tx._id);
      // If that was the last item on the page, step back a page.
      if (data.items.length === 1 && page > 1) setPage(page - 1);
      setModal(null); refresh();
    } catch (err) {
      setActionError(parseApiError(err).message);
    } finally {
      setDeleting(false);
    }
  };

  const { items, pagination } = data;

  // Exports everything matching the current filters (not just this page).
  async function onExport() {
    setExporting(true);
    setNotice('');
    try {
      const { truncated } = await exportTransactions({ ...filters, search: debouncedSearch });
      setNotice(truncated ? 'Exported the first 10,000 matches. Narrow the date range to export the rest.' : 'Export downloaded.');
    } catch {
      setNotice('Could not export right now. Please try again.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader title="Transactions" description="Add, search and import your income and expenses.">
        <button onClick={() => setModal({ kind: 'import' })} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/5">
          <FileUp size={16} aria-hidden="true" /> Import CSV
        </button>
        <button onClick={onExport} disabled={exporting} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/5 disabled:opacity-50">
          <Download size={16} aria-hidden="true" /> {exporting ? 'Exporting...' : 'Export CSV'}
        </button>
        <button onClick={() => setModal({ kind: 'form' })} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-ink-950 hover:opacity-90">
          <Plus size={16} aria-hidden="true" /> Add transaction
        </button>
      </PageHeader>

      {notice && <p role="status" className="mb-3 text-sm text-slate-300">{notice}</p>}

      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              type="search" aria-label="Search transactions" placeholder="Search description or category"
              value={filters.search} onChange={(e) => setFilter({ search: e.target.value })}
              className={`${field} w-full pl-9`}
            />
          </div>
          <select aria-label="Type" value={filters.type} onChange={(e) => setFilter({ type: e.target.value })} className={field}>
            <option value="">All types</option><option value="expense">Expenses</option><option value="income">Income</option>
          </select>
          <select aria-label="Category" value={filters.category} onChange={(e) => setFilter({ category: e.target.value })} className={field}>
            <option value="">All categories</option>
            {ALL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input type="date" aria-label="From date" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilter({ from: e.target.value })} className={field} />
          <input type="date" aria-label="To date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilter({ to: e.target.value })} className={field} />
        </div>
        <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
          <label className="inline-flex items-center gap-2">
            <ArrowDownUp size={14} aria-hidden="true" /> Sort
            <select value={filters.sort} onChange={(e) => setFilter({ sort: e.target.value })} className={`${field} py-1 text-xs`}>
              <option value="date_desc">Newest first</option><option value="date_asc">Oldest first</option>
              <option value="amount_desc">Largest amount</option><option value="amount_asc">Smallest amount</option>
            </select>
          </label>
          {hasFilters && <button onClick={() => { setFilters(INITIAL); setPage(1); }} className="text-accent hover:underline">Clear filters</button>}
        </div>

        {status === 'loading' && <p role="status" className="py-12 text-center text-sm text-slate-400">Loading transactions...</p>}

        {status === 'error' && (
          <div className="py-10 text-center" role="alert">
            <p className="text-sm text-danger">{error}</p>
            <button onClick={refresh} className="mt-3 rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-200 hover:bg-white/5">Try again</button>
          </div>
        )}

        {status === 'ready' && items.length === 0 && (
          hasFilters
            ? <EmptyState icon={Search} title="No matching transactions">Try different filters or clear them.</EmptyState>
            : <EmptyState icon={Receipt} title="No transactions yet">Add one manually or import a CSV from your bank.</EmptyState>
        )}

        {status === 'ready' && items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="pb-2 pr-3">Date</th><th className="pb-2 pr-3">Description</th><th className="pb-2 pr-3">Category</th><th className="pb-2 pr-3 text-right">Amount</th><th className="pb-2"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((t) => (
                  <tr key={t._id}>
                    <td className="whitespace-nowrap py-3 pr-3 text-slate-400">{formatDate(t.date)}</td>
                    <td className="max-w-[16rem] truncate py-3 pr-3 text-white" title={t.description}>
                    {t.recurringId && <Repeat size={12} className="mr-1.5 inline text-slate-500" aria-label="Recurring" />}
                    {t.description || <span className="text-slate-600">(no description)</span>}
                  </td>
                    <td className="py-3 pr-3">
                      <span className="rounded-full bg-ink-700 px-2.5 py-0.5 text-xs text-slate-300">{t.category}</span>
                      <CategorySourceTag source={t.categorySource} confidence={t.categoryConfidence} />
                    </td>
                    <td className={`whitespace-nowrap py-3 pr-3 text-right font-medium ${t.type === 'income' ? 'text-accent' : 'text-slate-200'}`}>
                      {t.type === 'income' ? '+' : '-'}{formatCurrency(t.amount)}
                    </td>
                    <td className="whitespace-nowrap py-3 text-right">
                      <button onClick={() => setModal({ kind: 'form', tx: t })} className="rounded-md p-1.5 text-slate-400 hover:bg-white/5 hover:text-white" aria-label={`Edit ${t.description || 'transaction'}`}><Pencil size={15} /></button>
                      <button onClick={() => { setActionError(''); setModal({ kind: 'delete', tx: t }); }} className="rounded-md p-1.5 text-slate-400 hover:bg-danger/10 hover:text-danger" aria-label={`Delete ${t.description || 'transaction'}`}><Trash2 size={15} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {status === 'ready' && <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} limit={pagination.limit} onPage={setPage} />}
      </Card>

      {modal?.kind === 'form' && (
        <Modal title={modal.tx ? 'Edit transaction' : 'Add transaction'} onClose={() => setModal(null)}>
          <TransactionForm transaction={modal.tx} onSaved={onSaved} onCancel={() => setModal(null)} />
        </Modal>
      )}

      {modal?.kind === 'delete' && (
        <Modal title="Delete transaction?" onClose={() => setModal(null)}>
          <p className="text-sm text-slate-300">
            {modal.tx.description || 'This transaction'} ({formatCurrency(modal.tx.amount)} on {formatDate(modal.tx.date)}) will be permanently deleted.
          </p>
          {actionError && <p role="alert" className="mt-3 rounded-lg bg-danger/10 p-3 text-xs text-danger">{actionError}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setModal(null)} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Cancel</button>
            <button onClick={confirmDelete} disabled={deleting} className="rounded-lg bg-danger px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">{deleting ? 'Deleting...' : 'Delete'}</button>
          </div>
        </Modal>
      )}

      {modal?.kind === 'import' && <CsvImportModal onClose={() => setModal(null)} onImported={refresh} />}
    </>
  );
}
