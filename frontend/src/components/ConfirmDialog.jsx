import { useState } from 'react';
import Modal from './Modal.jsx';
import { parseApiError } from '../services/api.js';

/** Generic "are you sure?" dialog. `onConfirm` should return a promise; errors are shown inside the dialog. */
export default function ConfirmDialog({ title, children, confirmLabel = 'Delete', onConfirm, onCancel }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    setBusy(true); setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError(parseApiError(err).message);
      setBusy(false);
    }
  };

  return (
    <Modal title={title} onClose={onCancel}>
      <div className="text-sm text-slate-300">{children}</div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-danger/10 p-3 text-xs text-danger">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onCancel} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Cancel</button>
        <button onClick={run} disabled={busy} className="rounded-lg bg-danger px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
          {busy ? 'Working...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
