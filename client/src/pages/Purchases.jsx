import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api';
import { fmtKg, fmtMoney, fmtNum } from '../format';
import { fmtDate, round2, toInputDate } from '../dates';
import { PAY_MODES, modeNotePlaceholder } from '../constants';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import PaymentForm from '../components/PaymentForm';
import BuyTabs from '../components/BuyTabs';
import AdjustmentField from '../components/AdjustmentField';
import { useToast } from '../components/Toast';

function PurchaseForm({ purchase, suppliers, presetSupplier, onClose, onSaved }) {
  const [supplierName, setSupplierName] = useState(purchase?.supplierName || presetSupplier || '');
  const [date, setDate] = useState(toInputDate(purchase?.date));
  const [weightKg, setWeightKg] = useState(purchase ? String(purchase.weightKg) : '');
  const [rate, setRate] = useState(purchase ? String(purchase.rate) : '');
  const [paid, setPaid] = useState('');
  const [mode, setMode] = useState('Cash');
  const [notes, setNotes] = useState(purchase?.notes || '');
  const [adjustment, setAdjustment] = useState(purchase?.adjustment ? String(purchase.adjustment) : '');
  const [adjNote, setAdjNote] = useState(purchase?.adjustmentNote || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const subtotal = round2((Number(weightKg) || 0) * (Number(rate) || 0));
  const total = round2(subtotal + (Number(adjustment) || 0));
  const change = purchase ? round2((Number(weightKg) || 0) - purchase.weightKg) : 0;
  const paidNum = Number(paid) || 0;
  const pending = round2(total - paidNum);
  const overPaid = paidNum > total;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const body = { supplierName, date, weightKg, rate, notes, adjustment: adjustment === '' ? 0 : adjustment, adjustmentNote: adjNote };
    if (!purchase) {
      body.paidAmount = paidNum;
      body.paymentMode = mode;
    }
    try {
      const res = purchase ? await api.put(`/purchases/${purchase._id}`, body) : await api.post('/purchases', body);
      onSaved(res, !!purchase);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={purchase ? 'Edit purchase' : 'Buy plastic waste'} onClose={onClose}>
      <form onSubmit={submit}>
        <label className="field">
          <span>Supplier name *</span>
          <input list="suppliers" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} required autoFocus placeholder="Who did you buy from?" />
          <datalist id="suppliers">
            {suppliers.map((s) => <option key={s} value={s} />)}
          </datalist>
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Weight (kg) *</span>
            <input type="number" inputMode="decimal" min="0.001" step="any" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} required />
          </label>
          <label className="field">
            <span>Rate per kg (₹) *</span>
            <input type="number" inputMode="decimal" min="0" step="any" value={rate} onChange={(e) => setRate(e.target.value)} required />
          </label>
        </div>

        <AdjustmentField subtotal={subtotal} adjustment={adjustment} setAdjustment={setAdjustment} note={adjNote} setNote={setAdjNote} />

        <div className="total-box">
          <span>Total amount</span>
          <b>{fmtMoney(total)}</b>
        </div>
        {purchase && change !== 0 && (
          <p className="hint">Your stock will {change > 0 ? 'go up' : 'go down'} by {fmtKg(Math.abs(change))}.</p>
        )}
        {!purchase && Number(weightKg) > 0 && <p className="hint">Your stock will go up by {fmtKg(weightKg)}.</p>}

        {purchase ? (
          <p className="hint">To record money given to this supplier, use the <b>Pay</b> button in the purchase list.</p>
        ) : (
          <fieldset className="pay-box">
            <legend>Payment to supplier</legend>
            <label className="field">
              <span>Amount paid now (₹)</span>
              <input type="number" inputMode="decimal" min="0" step="any" value={paid} onChange={(e) => setPaid(e.target.value)} placeholder="0" />
            </label>
            <div className="chips">
              <button type="button" className="chip" onClick={() => setPaid(total > 0 ? String(total) : '')}>Paid in full</button>
              <button type="button" className="chip" onClick={() => setPaid('')}>Nothing paid yet</button>
            </div>

            {paidNum > 0 && (
              <div className="field">
                <span>How did you pay?</span>
                <div className="segmented" role="radiogroup" aria-label="Payment mode">
                  {PAY_MODES.map((m) => (
                    <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                      {m}
                    </button>
                  ))}
                </div>
                <small className="muted">{modeNotePlaceholder(mode) !== 'Optional' ? `Tip: note the ${modeNotePlaceholder(mode).toLowerCase()} later in the supplier's payment entry.` : ''}</small>
              </div>
            )}

            <div className={`total-box ${pending > 0 ? 'pending' : ''}`}>
              <span>Pending to give supplier</span>
              <b>{fmtMoney(Math.max(pending, 0))}</b>
            </div>
            {overPaid && <p className="hint hint-bad">Amount paid is more than the total.</p>}
          </fieldset>
        )}

        <label className="field">
          <span>Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="field">
          <span>Notes</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
        </label>

        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <div className="btn-row end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || overPaid || total < 0}>{busy ? 'Saving…' : 'Save purchase'}</button>
        </div>
      </form>
    </Modal>
  );
}

function PayBadge({ p }) {
  if (p.pendingAmount <= 0) return <span className="badge badge-ok">Paid</span>;
  if (p.paidAmount > 0) return <span className="badge badge-warn">Part paid</span>;
  return <span className="badge badge-warn">Not paid</span>;
}

export default function Purchases() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const presetSupplier = params.get('supplier') || '';

  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(params.get('new') ? {} : null); // null | { purchase? }
  const [confirm, setConfirm] = useState(null);
  const [paying, setPaying] = useState(null); // purchase row being paid

  // Opened from a supplier page with ?new=1: clear it so a refresh doesn't reopen the form
  useEffect(() => {
    if (params.get('new')) setParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    setError('');
    const qs = new URLSearchParams();
    if (debouncedQ) qs.set('q', debouncedQ);
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    try {
      setData(await api.get(`/purchases?${qs}`));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const suppliers = useMemo(() => [...new Set((data?.purchases || []).map((p) => p.supplierName))], [data]);
  const filtered = Boolean(debouncedQ || from || to);

  const saved = (res, edited) => {
    setForm(null);
    const pendingNote = !edited && res.pendingAmount > 0 ? ` ${fmtMoney(res.pendingAmount)} is pending to give the supplier.` : '';
    toast(`${edited ? 'Purchase updated' : 'Purchase added'}. Stock is now ${fmtKg(res.stockKg)}.${pendingNote}`);
    load();
  };

  const remove = async () => {
    const res = await api.del(`/purchases/${confirm._id}`);
    setConfirm(null);
    toast(`Purchase deleted. Stock is now ${fmtKg(res.stockKg)}.`);
    load();
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Buy Waste</h1>
          <p className="muted">Every time you buy plastic waste, add it here. Your stock goes up.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setForm({})}>
          <Plus size={20} /> Add purchase
        </button>
      </div>

      <BuyTabs active="purchases" />

      <div className="filters">
        <label className="search">
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by supplier name" aria-label="Search by supplier name" />
        </label>
        <label className="field compact">
          <span>From</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field compact">
          <span>To</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        {(from || to) && (
          <button className="link-btn" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</button>
        )}
      </div>

      {error && <div className="alert alert-error" role="alert">{error} <button className="link-btn inline" onClick={load}>Try again</button></div>}
      {loading && <p className="muted center-pad">Loading…</p>}

      {data && (
        <>
          <div className="totals-strip">
            <span><b>{data.totals.count}</b> purchase{data.totals.count === 1 ? '' : 's'}</span>
            <span><b>{fmtKg(data.totals.weightKg)}</b> bought</span>
            <span><b>{fmtMoney(data.totals.amount)}</b> total</span>
            <span><b>{fmtMoney(data.totals.pending)}</b> pending to give</span>
          </div>

          {data.purchases.length === 0 ? (
            <div className="card empty">
              <p><b>{filtered ? 'No purchases match your search.' : 'No purchases yet.'}</b></p>
              <p className="muted">{filtered ? 'Try a different name or date range.' : 'Tap "Add purchase" to record the plastic waste you bought.'}</p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Supplier</th>
                  <th className="num">Weight</th>
                  <th className="num">Rate / kg</th>
                  <th className="num">Amount</th>
                  <th>Payment</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.purchases.map((p) => (
                  <tr key={p._id}>
                    <td data-label="Date">{fmtDate(p.date)}</td>
                    <td data-label="Supplier"><b>{p.supplierName}</b>{p.notes && <div className="muted small">{p.notes}</div>}</td>
                    <td data-label="Weight" className="num">{fmtKg(p.weightKg)}</td>
                    <td data-label="Rate / kg" className="num">₹{fmtNum(p.rate)}</td>
                    <td data-label="Amount" className="num"><b>{fmtMoney(p.totalAmount)}</b>{p.adjustment ? <div className="muted small">incl. {p.adjustment > 0 ? '+' : '−'}₹{fmtNum(Math.abs(p.adjustment))} {p.adjustmentNote || (p.adjustment > 0 ? 'extra' : 'less')}</div> : null}</td>
                    <td data-label="Payment" className="pay-cell">
                      <PayBadge p={p} />
                      {p.pendingAmount > 0 && (
                        <button className="link-btn inline-left" onClick={() => setPaying(p)}>
                          {fmtMoney(p.pendingAmount)} pending · Pay
                        </button>
                      )}
                    </td>
                    <td className="actions">
                      <button className="btn btn-ghost btn-small" onClick={() => setForm({ purchase: p })}><Pencil size={16} /> Edit</button>
                      <button className="btn btn-ghost btn-small danger" onClick={() => setConfirm(p)}><Trash2 size={16} /> Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}

      {form && (
        <PurchaseForm
          purchase={form.purchase}
          suppliers={suppliers}
          presetSupplier={presetSupplier}
          onClose={() => setForm(null)}
          onSaved={saved}
        />
      )}
      {paying && (
        <PaymentForm
          supplierName={paying.supplierName}
          balance={paying.supplierBalance}
          onClose={() => setPaying(null)}
          onSaved={(res) => {
            setPaying(null);
            toast(`Payment saved. You now owe ${paying.supplierName} ${fmtMoney(res.summary.balance)}.`);
            load();
          }}
        />
      )}
      {confirm && (
        <ConfirmDialog title="Delete this purchase?" onConfirm={remove} onClose={() => setConfirm(null)}>
          <p>
            {fmtKg(confirm.weightKg)} bought from <b>{confirm.supplierName}</b> on {fmtDate(confirm.date)}.
          </p>
          <p className="muted">Your stock will go down by {fmtKg(confirm.weightKg)}. If that is more than what you have in hand, the app will stop you. Any payment made together with this purchase is removed as well.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
