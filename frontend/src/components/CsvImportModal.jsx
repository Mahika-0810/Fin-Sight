import { useState } from 'react';
import { FileUp } from 'lucide-react';
import CategorySourceTag from './CategorySourceTag.jsx';
import Modal from './Modal.jsx';
import { importCsv } from '../services/transactionsApi.js';
import { parseApiError } from '../services/api.js';
import { formatCurrency } from '../utils/format.js';

const MAX_BYTES = 1_000_000;

function Stat({ label, value, tone = 'text-white' }) {
  return (
    <div className="rounded-lg bg-ink-900 p-3 text-center">
      <p className={`text-xl font-semibold ${tone}`}>{value}</p>
      <p className="text-xs text-slate-400">{label}</p>
    </div>
  );
}

/**
 * Two-step import: (1) upload -> server validates and reports (dryRun, nothing saved),
 * (2) user confirms -> server saves. Nothing is written without the user seeing the report.
 */
export default function CsvImportModal({ onClose, onImported }) {
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    setReport(null); setError(''); setDone(null);
    if (!file) return;
    if (file.size > MAX_BYTES) return setError('File is too large (1 MB max).');
    if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') return setError('Please choose a .csv file.');

    setBusy(true);
    try {
      const text = await file.text();
      setCsv(text); setFileName(file.name);
      setReport(await importCsv(text, true)); // dry run
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true); setError('');
    try {
      const result = await importCsv(csv, false);
      setDone(result.summary);
      onImported();
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const s = report?.summary;

  return (
    <Modal title="Import transactions from CSV" onClose={onClose} wide>
      {done ? (
        <div className="py-6 text-center">
          <p className="text-lg font-semibold text-accent">Imported {done.imported} transactions</p>
          <p className="mt-1 text-sm text-slate-400">{done.duplicates} duplicates skipped, {done.invalid} invalid rows ignored.</p>
          <button onClick={onClose} className="mt-6 rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-ink-950">Done</button>
        </div>
      ) : (
        <>
          <div className="mb-4 rounded-lg bg-ink-900 p-3 text-xs text-slate-400">
            Required columns: <b className="text-slate-300">date</b>, <b className="text-slate-300">description</b>, <b className="text-slate-300">amount</b>.
            Optional: <b className="text-slate-300">type</b> (income/expense or credit/debit) and <b className="text-slate-300">category</b>.
            Dates: YYYY-MM-DD or DD/MM/YYYY. Without a type column, negative amounts are expenses and positive amounts are income.
          </div>

          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-white/15 px-4 py-8 text-center hover:border-accent/50">
            <FileUp size={24} className="text-accent" aria-hidden="true" />
            <span className="text-sm text-slate-300">{fileName || 'Choose a CSV file'}</span>
            <input type="file" accept=".csv,text/csv" onChange={onFile} className="sr-only" />
          </label>

          {busy && <p role="status" className="mt-4 text-sm text-slate-400">Working...</p>}
          {error && <p role="alert" className="mt-4 rounded-lg bg-danger/10 p-3 text-xs text-danger">{error}</p>}

          {s && (
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Rows in file" value={s.totalRows} />
                <Stat label="Will import" value={s.toImport} tone="text-accent" />
                <Stat label="Duplicates" value={s.duplicates} tone={s.duplicates ? 'text-warn' : 'text-white'} />
                <Stat label="Invalid" value={s.invalid} tone={s.invalid ? 'text-danger' : 'text-white'} />
              </div>

              {report.invalid.length > 0 && (
                <details className="rounded-lg bg-ink-900 p-3 text-xs" open>
                  <summary className="cursor-pointer font-medium text-danger">Invalid rows (these will be skipped)</summary>
                  <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-slate-400">
                    {report.invalid.map((r) => <li key={r.line}>Line {r.line}: {r.errors.join('; ')}</li>)}
                  </ul>
                </details>
              )}

              {report.importPreview.length > 0 && (
                <div className="overflow-x-auto rounded-lg bg-ink-900">
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-500"><tr><th className="p-2">Date</th><th className="p-2">Description</th><th className="p-2">Category</th><th className="p-2 text-right">Amount</th></tr></thead>
                    <tbody className="text-slate-300">
                      {report.importPreview.map((r) => (
                        <tr key={r.line} className="border-t border-white/5">
                          <td className="p-2">{r.date}</td><td className="p-2">{r.description}</td><td className="p-2">{r.category}<CategorySourceTag source={r.categorySource} confidence={r.categoryConfidence} /></td>
                          <td className="p-2 text-right">{r.type === 'income' ? '+' : '-'}{formatCurrency(r.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {s.toImport > report.importPreview.length && (
                    <p className="border-t border-white/5 p-2 text-xs text-slate-500">Showing the first {report.importPreview.length} of {s.toImport}.</p>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button onClick={onClose} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Cancel</button>
                <button onClick={confirm} disabled={busy || s.toImport === 0} className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-ink-950 hover:opacity-90 disabled:opacity-50">
                  {s.toImport === 0 ? 'Nothing to import' : `Import ${s.toImport} transactions`}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
