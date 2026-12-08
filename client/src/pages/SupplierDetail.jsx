import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDownToLine, ArrowLeft, HandCoins, Pencil, Trash2 } from 'lucide-react';
import { api } from '../api';
import { fmtKg, fmtMoney } from '../format';
import { fmtDate } from '../dates';
import PaymentForm from '../components/PaymentForm';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';

const TABS = [
  { id: 'all', label: 'All activity' },
  { id: 'purchase', label: 'Purchases' },
  { id: 'payment', label: 'Payments' },
];

export default function SupplierDetail() {
  const { key } = useParams();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');
  const [paying, setPaying] = useState(null); // {} for new, { payment } for edit
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await api.get(`/suppliers/ledger?key=${encodeURIComponent(key)}`));
    } catch (e) {
      setError(e.message);
    }
  }, [key]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div>
        <Link to="/suppliers" className="back"><ArrowLeft size={18} /> All suppliers</Link>
        <div className="alert alert-error" role="alert">{error}</div>
      </div>
    );
  }
  if (!data) return <p className="muted center-pad">Loading…</p>;

  const { supplier, summary, timeline } = data;
  const rows = timeline.filter((e) => tab === 'all' || e.type === tab).reverse(); // newest first

  const removePayment = async () => {
    const res = await api.del(`/suppliers/payments/${confirm._id}`);
    setConfirm(null);
    toast(`Payment deleted. You now owe ${fmtMoney(res.summary.balance)}.`);
    load();
  };

  return (
    <div>
      <Link to="/suppliers" className="back"><ArrowLeft size={18} /> All suppliers</Link>

      <div className="page-head">
        <div>
          <h1>{supplier.name}</h1>
          <p className="muted small">Supplier khata: what you bought and what you paid</p>
        </div>
      </div>

      <div className="grid stats khata-stats">
        <div className="card stat">
          <span className="muted small">Total bought</span>
          <div className="big sm">{fmtMoney(summary.totalPurchases)}</div>
          <span className="hint">{fmtKg(summary.totalKg)}</span>
        </div>
        <div className="card stat">
          <span className="muted small">Total paid</span>
          <div className="big sm">{fmtMoney(summary.totalPaid)}</div>
        </div>
        <div className={`card stat ${summary.balance > 0 ? 'stat-due' : ''}`}>
          <span className="muted small">{summary.balance < 0 ? 'Paid in advance' : 'Pending to give'}</span>
          <div className="big sm">{fmtMoney(Math.abs(summary.balance))}</div>
          {summary.balance === 0 && <span className="hint">All clear</span>}
        </div>
      </div>

      <div className="btn-row cta-row">
        <button className="btn btn-primary" onClick={() => setPaying({})}>
          <HandCoins size={20} /> Pay supplier
        </button>
        <Link className="btn btn-ghost" to={`/purchases?new=1&supplier=${encodeURIComponent(supplier.name)}`}>
          <ArrowDownToLine size={20} /> Buy scrape from them
        </Link>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="card empty"><p className="muted">Nothing here yet.</p></div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Details</th>
              <th className="num">You bought</th>
              <th className="num">You paid</th>
              {tab === 'all' && <th className="num">You owe</th>}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={`${e.type}-${e.id}`}>
                <td data-label="Date">{fmtDate(e.date)}</td>
                <td data-label="Details">
                  {e.description}
                  {e.record.notes && <div className="muted small">{e.record.notes}</div>}
                </td>
                <td data-label="You bought" className="num debit">{e.bought ? fmtMoney(e.bought) : '–'}</td>
                <td data-label="You paid" className="num credit">{e.paid ? fmtMoney(e.paid) : '–'}</td>
                {tab === 'all' && <td data-label="You owe" className="num"><b>{fmtMoney(e.balance)}</b></td>}
                <td className="actions">
                  {e.type === 'payment' ? (
                    <>
                      <button className="btn btn-ghost btn-small" onClick={() => setPaying({ payment: e.record })}><Pencil size={16} /> Edit</button>
                      <button className="btn btn-ghost btn-small danger" onClick={() => setConfirm(e.record)}><Trash2 size={16} /> Delete</button>
                    </>
                  ) : (
                    <Link className="btn btn-ghost btn-small" to="/purchases"><Pencil size={16} /> Edit in Buy Scrape</Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {paying && (
        <PaymentForm
          payment={paying.payment}
          supplierName={supplier.name}
          balance={summary.balance}
          onClose={() => setPaying(null)}
          onSaved={(res, edited) => {
            setPaying(null);
            toast(`Payment ${edited ? 'updated' : 'saved'}. You now owe ${fmtMoney(res.summary.balance)}.`);
            load();
          }}
        />
      )}
      {confirm && (
        <ConfirmDialog title="Delete this payment?" onConfirm={removePayment} onClose={() => setConfirm(null)}>
          <p>{fmtMoney(confirm.amount)} paid by {confirm.mode} on {fmtDate(confirm.date)}.</p>
          <p className="muted">The amount pending to give this supplier will go up by {fmtMoney(confirm.amount)}.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
