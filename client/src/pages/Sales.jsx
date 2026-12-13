import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import { fmtKg, fmtMoney, fmtNum } from '../format';
import { fmtDate } from '../dates';
import SaleForm from '../components/SaleForm';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';

export default function Sales() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const presetCustomer = params.get('customer') || '';

  const [customers, setCustomers] = useState([]);
  const [customerFilter, setCustomerFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sales, setSales] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState(params.get('new') ? {} : null); // null | { sale? }
  const [confirm, setConfirm] = useState(null);

  // Opened from a customer's page with ?new=1: clear the flag so refresh doesn't reopen the form
  useEffect(() => {
    if (params.get('new')) setParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api.get('/customers').then((r) => setCustomers(r.customers)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setError('');
    const qs = new URLSearchParams();
    if (customerFilter) qs.set('customer', customerFilter);
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    try {
      setSales((await api.get(`/sales?${qs}`)).sales);
    } catch (e) {
      setError(e.message);
    }
  }, [customerFilter, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const totals = (sales || []).reduce((t, s) => ({ kg: t.kg + s.weightKg, amount: t.amount + s.totalAmount }), { kg: 0, amount: 0 });
  const filtered = Boolean(customerFilter || from || to);

  const saved = (res, edited) => {
    setForm(null);
    toast(`Sale ${edited ? 'updated' : 'saved'}. Stock is now ${fmtKg(res.stockKg)}.`);
    load();
  };

  const remove = async () => {
    const res = await api.del(`/sales/${confirm._id}`);
    setConfirm(null);
    toast(`Sale deleted. ${fmtKg(confirm.weightKg)} returned to stock (now ${fmtKg(res.stockKg)}).`);
    load();
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Sell Granules</h1>
          <p className="muted">Record every sale here. Stock goes down and the customer's balance goes up.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setForm({})}>
          <Plus size={20} /> New sale
        </button>
      </div>

      <div className="filters">
        <label className="field compact grow">
          <span>Customer</span>
          <select value={customerFilter} onChange={(e) => setCustomerFilter(e.target.value)}>
            <option value="">All customers</option>
            {customers.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </label>
        <label className="field compact">
          <span>From</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field compact">
          <span>To</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        {filtered && <button className="link-btn" onClick={() => { setCustomerFilter(''); setFrom(''); setTo(''); }}>Clear filters</button>}
      </div>

      {error && <div className="alert alert-error" role="alert">{error} <button className="link-btn inline" onClick={load}>Try again</button></div>}
      {!sales && !error && <p className="muted center-pad">Loading…</p>}

      {sales && (
        <>
          <div className="totals-strip">
            <span><b>{sales.length}</b> sale{sales.length === 1 ? '' : 's'}</span>
            <span><b>{fmtKg(totals.kg)}</b> sold</span>
            <span><b>{fmtMoney(totals.amount)}</b> total</span>
          </div>

          {sales.length === 0 ? (
            <div className="card empty">
              <p><b>{filtered ? 'No sales match these filters.' : 'No sales yet.'}</b></p>
              <p className="muted">{filtered ? 'Try clearing the filters.' : 'Tap "New sale" to sell granules to a customer.'}</p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Granules</th>
                  <th className="num">Weight</th>
                  <th className="num">Rate / kg</th>
                  <th className="num">Total</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s._id}>
                    <td data-label="Date">{fmtDate(s.date)}</td>
                    <td data-label="Customer">
                      {s.customer ? <Link className="text-link" to={`/customers/${s.customer._id}`}><b>{s.customer.name}</b></Link> : '–'}
                    </td>
                    <td data-label="Granules">{s.granuleType}</td>
                    <td data-label="Weight" className="num">{fmtKg(s.weightKg)}</td>
                    <td data-label="Rate / kg" className="num">₹{fmtNum(s.ratePerKg)}</td>
                    <td data-label="Total" className="num"><b>{fmtMoney(s.totalAmount)}</b>{s.adjustment ? <div className="muted small">incl. {s.adjustment > 0 ? '+' : '−'}₹{fmtNum(Math.abs(s.adjustment))} {s.adjustmentNote || (s.adjustment > 0 ? 'extra' : 'less')}</div> : null}</td>
                    <td className="actions">
                      <button className="btn btn-ghost btn-small" onClick={() => setForm({ sale: s })}><Pencil size={16} /> Edit</button>
                      <button className="btn btn-ghost btn-small danger" onClick={() => setConfirm(s)}><Trash2 size={16} /> Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}

      {form && (
        <SaleForm
          sale={form.sale}
          customers={customers}
          presetCustomer={presetCustomer}
          onClose={() => setForm(null)}
          onSaved={saved}
        />
      )}
      {confirm && (
        <ConfirmDialog title="Delete this sale?" onConfirm={remove} onClose={() => setConfirm(null)}>
          <p>{confirm.granuleType}, {fmtKg(confirm.weightKg)} to <b>{confirm.customer?.name}</b> for {fmtMoney(confirm.totalAmount)}.</p>
          <p className="muted">{fmtKg(confirm.weightKg)} will go back into your stock and the customer's balance will go down.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
