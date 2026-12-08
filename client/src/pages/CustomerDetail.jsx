import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, HandCoins, MessageCircle, Pencil, Phone, Trash2, ArrowUpFromLine } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { fmtKg, fmtMoney } from '../format';
import { fmtDate, whatsappLink } from '../dates';
import CustomerForm from '../components/CustomerForm';
import PaymentForm from '../components/PaymentForm';
import SaleForm from '../components/SaleForm';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';

const TABS = [
  { id: 'all', label: 'All activity' },
  { id: 'sale', label: 'Sales' },
  { id: 'payment', label: 'Payments' },
];

export default function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');
  const [modal, setModal] = useState(null); // { type: 'customer' | 'payment' | 'sale', record? }
  const [confirm, setConfirm] = useState(null); // { kind: 'customer' | 'sale' | 'payment', record }

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await api.get(`/customers/${id}`));
    } catch (e) {
      setError(e.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div>
        <Link to="/customers" className="back"><ArrowLeft size={18} /> All customers</Link>
        <div className="alert alert-error" role="alert">{error}</div>
      </div>
    );
  }
  if (!data) return <p className="muted center-pad">Loading…</p>;

  const { customer, summary, timeline } = data;
  const rows = timeline.filter((e) => tab === 'all' || e.type === tab).reverse(); // newest first
  const reminder = whatsappLink(
    customer.phone,
    `Hello ${customer.name}, this is a reminder that ₹${summary.balance} is pending with us. Please clear it at your earliest convenience. Thank you.\n\n${user.companyName}`
  );

  const afterSave = (message) => {
    setModal(null);
    toast(message);
    load();
  };

  const doDelete = async () => {
    const { kind, record } = confirm;
    if (kind === 'customer') {
      await api.del(`/customers/${customer._id}`);
      toast(`${customer.name} deleted.`);
      navigate('/customers', { replace: true });
      return;
    }
    if (kind === 'sale') {
      const res = await api.del(`/sales/${record._id}`);
      toast(`Sale deleted. ${fmtKg(record.weightKg)} returned to stock (now ${fmtKg(res.stockKg)}).`);
    } else {
      await api.del(`/payments/${record._id}`);
      toast('Payment deleted. Balance updated.');
    }
    setConfirm(null);
    load();
  };

  return (
    <div>
      <Link to="/customers" className="back"><ArrowLeft size={18} /> All customers</Link>

      <div className="page-head">
        <div>
          <h1>{customer.name}</h1>
          <p className="muted small">
            {customer.phone && <><Phone size={14} /> {customer.phone} · </>}
            {customer.address || 'Customer khata'}
          </p>
        </div>
        <div className="btn-row">
          <button className="btn btn-ghost btn-small" onClick={() => setModal({ type: 'customer' })}><Pencil size={16} /> Edit</button>
          <button className="btn btn-ghost btn-small danger" onClick={() => setConfirm({ kind: 'customer' })}><Trash2 size={16} /> Delete</button>
        </div>
      </div>

      <div className="grid stats khata-stats">
        <div className="card stat">
          <span className="muted small">Total sales</span>
          <div className="big sm">{fmtMoney(summary.totalSales)}</div>
          <span className="hint">{fmtKg(summary.totalKg)} sold</span>
        </div>
        <div className="card stat">
          <span className="muted small">Total paid</span>
          <div className="big sm">{fmtMoney(summary.totalPaid)}</div>
        </div>
        <div className={`card stat ${summary.balance > 0 ? 'stat-due' : ''}`}>
          <span className="muted small">{summary.balance < 0 ? 'Paid in advance' : 'Balance due'}</span>
          <div className="big sm">{fmtMoney(Math.abs(summary.balance))}</div>
          {summary.balance === 0 && <span className="hint">All clear</span>}
        </div>
      </div>

      <div className="btn-row cta-row">
        <button className="btn btn-primary" onClick={() => setModal({ type: 'payment' })}>
          <HandCoins size={20} /> Receive payment
        </button>
        <Link className="btn btn-ghost" to={`/sales?new=1&customer=${customer._id}`}>
          <ArrowUpFromLine size={20} /> Sell granules
        </Link>
        {reminder && summary.balance > 0 && (
          <a className="btn btn-ghost" href={reminder} target="_blank" rel="noreferrer">
            <MessageCircle size={20} /> WhatsApp reminder
          </a>
        )}
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="card empty">
          <p className="muted">
            {tab === 'payment' ? 'No payments received yet.' : tab === 'sale' ? 'No sales yet.' : 'Nothing here yet. Record a sale or a payment to start this khata.'}
          </p>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Details</th>
              <th className="num">You sold</th>
              <th className="num">You received</th>
              {tab === 'all' && <th className="num">Balance</th>}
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
                <td data-label="You sold" className="num debit">{e.debit ? fmtMoney(e.debit) : '–'}</td>
                <td data-label="You received" className="num credit">{e.credit ? fmtMoney(e.credit) : '–'}</td>
                {tab === 'all' && <td data-label="Balance" className="num"><b>{fmtMoney(e.balance)}</b></td>}
                <td className="actions">
                  <button className="btn btn-ghost btn-small" onClick={() => setModal({ type: e.type, record: e.record })}><Pencil size={16} /> Edit</button>
                  <button className="btn btn-ghost btn-small danger" onClick={() => setConfirm({ kind: e.type, record: e.record })}><Trash2 size={16} /> Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {modal?.type === 'customer' && (
        <CustomerForm customer={customer} onClose={() => setModal(null)} onSaved={() => afterSave('Customer updated.')} />
      )}
      {modal?.type === 'payment' && (
        <PaymentForm
          payment={modal.record}
          customerId={customer._id}
          balance={summary.balance}
          onClose={() => setModal(null)}
          onSaved={(res, edited) => afterSave(`Payment ${edited ? 'updated' : 'saved'}. Balance due is now ${fmtMoney(res.summary.balance)}.`)}
        />
      )}
      {modal?.type === 'sale' && (
        <SaleForm
          sale={modal.record}
          lockedCustomer={customer}
          onClose={() => setModal(null)}
          onSaved={(res) => afterSave(`Sale updated. Stock is now ${fmtKg(res.stockKg)}.`)}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.kind === 'customer' ? `Delete ${customer.name}?` : `Delete this ${confirm.kind}?`}
          onConfirm={doDelete}
          onClose={() => setConfirm(null)}
        >
          {confirm.kind === 'customer' && <p>This customer will be removed. You can only do this when they have no sales or payments.</p>}
          {confirm.kind === 'sale' && (
            <>
              <p>{confirm.record.granuleType}, {fmtKg(confirm.record.weightKg)} for {fmtMoney(confirm.record.totalAmount)}.</p>
              <p className="muted">{fmtKg(confirm.record.weightKg)} will go back into your stock and the customer's balance will go down.</p>
            </>
          )}
          {confirm.kind === 'payment' && (
            <>
              <p>{fmtMoney(confirm.record.amount)} received by {confirm.record.mode} on {fmtDate(confirm.record.date)}.</p>
              <p className="muted">The customer's balance due will go up by this amount.</p>
            </>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
