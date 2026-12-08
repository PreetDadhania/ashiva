import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from '../api';
import { fmtKg } from '../format';
import { fmtDate, todayISO } from '../dates';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';

const REASONS = ['Washing loss', 'Moisture', 'Melting / extrusion loss', 'Dirt & impurities'];

export default function Losses() {
  const toast = useToast();
  const [losses, setLosses] = useState(null);
  const [stock, setStock] = useState(null);
  const [error, setError] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [reason, setReason] = useState(REASONS[0]);
  const [date, setDate] = useState(todayISO());
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const [l, d] = await Promise.all([api.get('/losses'), api.get('/dashboard')]);
      setLosses(l.losses);
      setStock(d.stock.totalRawMaterialKg);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    setBusy(true);
    try {
      const res = await api.post('/losses', { weightKg, reason, date });
      setWeightKg('');
      toast(`Wastage saved. Stock is now ${fmtKg(res.stockKg)}.`);
      load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const res = await api.del(`/losses/${confirm._id}`);
    setConfirm(null);
    toast(`Entry deleted. Stock is now ${fmtKg(res.stockKg)}.`);
    load();
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Wastage</h1>
          <p className="muted">Washing and melting always lose some weight. Log it here so the app matches the bags in your godown.</p>
        </div>
      </div>

      {error && <div className="alert alert-error" role="alert">{error} <button className="link-btn inline" onClick={load}>Try again</button></div>}

      <div className="two-col">
        <form className="card" onSubmit={submit}>
          <div className="card-head"><h2>Log wastage</h2></div>
          {stock != null && <p className="hint">Stock in hand right now: <b>{fmtKg(stock)}</b></p>}

          <label className="field">
            <span>Weight lost (kg) *</span>
            <input type="number" inputMode="decimal" min="0.001" step="any" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} required />
          </label>

          <div className="field">
            <span>What caused it?</span>
            <div className="chips">
              {REASONS.map((r) => (
                <button key={r} type="button" className={`chip ${reason === r ? 'on' : ''}`} onClick={() => setReason(r)}>{r}</button>
              ))}
            </div>
            <input value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason" />
          </div>

          <label className="field">
            <span>Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>

          {Number(weightKg) > 0 && <p className="hint">Your stock will go down by {fmtKg(weightKg)}.</p>}
          {formError && <div className="alert alert-error" role="alert">{formError}</div>}
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Saving…' : 'Subtract from stock'}</button>
        </form>

        <div>
          <h2 className="section-title tight">Past entries</h2>
          {!losses && !error && <p className="muted">Loading…</p>}
          {losses && losses.length === 0 && (
            <div className="card empty"><p className="muted">No wastage logged yet.</p></div>
          )}
          <div className="list">
            {(losses || []).map((l) => (
              <div key={l._id} className="card list-row">
                <div>
                  <b>{fmtKg(l.weightKg)}</b>
                  <div className="muted small">{l.reason} · {fmtDate(l.date)}</div>
                </div>
                <button className="btn btn-ghost btn-small danger" onClick={() => setConfirm(l)}><Trash2 size={16} /> Delete</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {confirm && (
        <ConfirmDialog title="Delete this entry?" onConfirm={remove} onClose={() => setConfirm(null)}>
          <p>{fmtKg(confirm.weightKg)} · {confirm.reason}</p>
          <p className="muted">{fmtKg(confirm.weightKg)} will be added back to your stock.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
