import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { fmtKg, fmtMoney } from '../format';
import { round2, toInputDate } from '../dates';
import Modal from './Modal';
import AdjustmentField from './AdjustmentField';

const TYPES = ['HDPE granules', 'LDPE granules', 'LLDPE granules', 'PP granules', 'PVC granules', 'Mixed granules'];

// customers: list to choose from. lockedCustomer: fixes the customer (used inside a customer's khata).
export default function SaleForm({ sale, customers = [], lockedCustomer, presetCustomer, onClose, onSaved }) {
  const [customer, setCustomer] = useState(lockedCustomer?._id || sale?.customer?._id || sale?.customer || presetCustomer || '');
  const [granuleType, setGranuleType] = useState(sale?.granuleType || '');
  const [weightKg, setWeightKg] = useState(sale ? String(sale.weightKg) : '');
  const [ratePerKg, setRatePerKg] = useState(sale ? String(sale.ratePerKg) : '');
  const [date, setDate] = useState(toInputDate(sale?.date));
  const [notes, setNotes] = useState(sale?.notes || '');
  const [adjustment, setAdjustment] = useState(sale?.adjustment ? String(sale.adjustment) : '');
  const [adjNote, setAdjNote] = useState(sale?.adjustmentNote || '');
  const [stock, setStock] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/dashboard').then((d) => setStock(d.stock.totalRawMaterialKg)).catch(() => {});
  }, []);

  // When editing, the old weight of this sale goes back into stock first
  const available = stock == null ? null : stock + (sale ? sale.weightKg : 0);
  const w = Number(weightKg) || 0;
  const subtotal = round2(w * (Number(ratePerKg) || 0));
  const total = round2(subtotal + (Number(adjustment) || 0));
  const over = available != null && w > available;
  const noCustomers = !lockedCustomer && customers.length === 0;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const body = { customer, granuleType, weightKg, ratePerKg, date, notes, adjustment: adjustment === '' ? 0 : adjustment, adjustmentNote: adjNote };
    try {
      const res = sale ? await api.put(`/sales/${sale._id}`, body) : await api.post('/sales', body);
      onSaved(res, !!sale);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={sale ? 'Edit sale' : 'Sell granules'} onClose={onClose}>
      {noCustomers ? (
        <div>
          <p>You need to add a customer before you can record a sale.</p>
          <Link to="/customers" className="btn btn-primary btn-block">Add a customer</Link>
        </div>
      ) : (
        <form onSubmit={submit}>
          <label className="field">
            <span>Customer *</span>
            {lockedCustomer ? (
              <input value={lockedCustomer.name} disabled />
            ) : (
              <select value={customer} onChange={(e) => setCustomer(e.target.value)} required>
                <option value="">Choose a customer…</option>
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            )}
          </label>

          <label className="field">
            <span>Type of granules *</span>
            <input list="granule-types" value={granuleType} onChange={(e) => setGranuleType(e.target.value)} required placeholder="e.g. HDPE granules" />
            <datalist id="granule-types">
              {TYPES.map((t) => <option key={t} value={t} />)}
            </datalist>
          </label>

          <div className="form-grid">
            <label className="field">
              <span>Weight (kg) *</span>
              <input type="number" inputMode="decimal" min="0.001" step="any" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} required />
            </label>
            <label className="field">
              <span>Rate per kg (₹) *</span>
              <input type="number" inputMode="decimal" min="0" step="any" value={ratePerKg} onChange={(e) => setRatePerKg(e.target.value)} required />
            </label>
          </div>

          {available != null && (
            <p className={`hint ${over ? 'hint-bad' : ''}`}>
              {over
                ? `Not enough stock. You only have ${fmtKg(available)} available.`
                : `Stock available: ${fmtKg(available)}`}
            </p>
          )}

          <AdjustmentField subtotal={subtotal} adjustment={adjustment} setAdjustment={setAdjustment} note={adjNote} setNote={setAdjNote} />

          <div className="total-box">
            <span>Total amount</span>
            <b>{fmtMoney(total)}</b>
          </div>

          <label className="field">
            <span>Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className="field">
            <span>Notes</span>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional. Vehicle number, bill number…" />
          </label>

          {error && <div className="alert alert-error" role="alert">{error}</div>}
          <div className="btn-row end">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" disabled={busy || over || total < 0}>{busy ? 'Saving…' : 'Save sale'}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
