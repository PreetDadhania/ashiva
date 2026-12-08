import { useState } from 'react';
import { api } from '../api';
import { fmtMoney } from '../format';
import { toInputDate } from '../dates';
import { PAY_MODES, modeNotePlaceholder } from '../constants';
import Modal from './Modal';

/**
 * One form for both directions of money:
 *  - Customer payment (money received): pass `customerId`
 *  - Supplier payment (money given):    pass `supplierName`
 */
export default function PaymentForm({ payment, customerId, supplierName, balance, onClose, onSaved }) {
  const isSupplier = Boolean(supplierName);
  const [amount, setAmount] = useState(payment ? String(payment.amount) : '');
  const [mode, setMode] = useState(payment?.mode || 'Cash');
  const [date, setDate] = useState(toInputDate(payment?.date));
  const [notes, setNotes] = useState(payment?.notes || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const body = isSupplier
      ? { supplierName, amount, mode, date, notes }
      : { customer: customerId, amount, mode, date, notes };
    const base = isSupplier ? '/suppliers/payments' : '/payments';
    try {
      const res = payment ? await api.put(`${base}/${payment._id}`, body) : await api.post(base, body);
      onSaved(res, !!payment);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={payment ? 'Edit payment' : isSupplier ? 'Pay supplier' : 'Receive payment'} onClose={onClose}>
      <form onSubmit={submit}>
        {!payment && balance > 0 && (
          <p className="hint">
            {isSupplier ? <>You still owe <b>{supplierName}</b> </> : <>This customer owes you </>}
            <b>{fmtMoney(balance)}</b>.{' '}
            <button type="button" className="link-btn inline" onClick={() => setAmount(String(balance))}>
              Fill full amount
            </button>
          </p>
        )}
        <label className="field">
          <span>{isSupplier ? 'Amount paid (₹) *' : 'Amount received (₹) *'}</span>
          <input type="number" inputMode="decimal" min="0.01" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} required autoFocus />
        </label>

        <div className="field">
          <span>{isSupplier ? 'How did you pay?' : 'How did they pay?'}</span>
          <div className="segmented" role="radiogroup" aria-label="Payment mode">
            {PAY_MODES.map((m) => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                {m}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="field">
          <span>Notes</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={modeNotePlaceholder(mode)} />
        </label>

        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <div className="btn-row end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save payment'}</button>
        </div>
      </form>
    </Modal>
  );
}
