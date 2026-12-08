import { useState } from 'react';
import Modal from './Modal';

// onConfirm should throw on failure (message is shown here) and the parent closes the dialog on success.
export default function ConfirmDialog({ title, children, confirmLabel = 'Yes, delete', onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={title} onClose={onClose} dismissOnBackdrop>
      <div className="confirm-body">{children}</div>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="btn-row end">
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="button" className="btn btn-danger" onClick={run} disabled={busy}>
          {busy ? 'Please wait…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
