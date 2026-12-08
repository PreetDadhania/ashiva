import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Phone, Plus, Search } from 'lucide-react';
import { api } from '../api';
import { fmtKg, fmtMoney } from '../format';
import CustomerForm from '../components/CustomerForm';
import { useToast } from '../components/Toast';

export default function Customers() {
  const navigate = useNavigate();
  const toast = useToast();
  const [customers, setCustomers] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('name');
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setCustomers((await api.get('/customers')).customers);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const list = useMemo(() => {
    if (!customers) return [];
    const term = q.trim().toLowerCase();
    const out = customers.filter((c) => !term || c.name.toLowerCase().includes(term) || (c.phone || '').includes(term));
    return sort === 'balance' ? [...out].sort((a, b) => b.balance - a.balance) : out;
  }, [customers, q, sort]);

  const totalDue = (customers || []).reduce((s, c) => s + Math.max(c.balance, 0), 0);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Customers</h1>
          <p className="muted">Your parties. Tap a customer to see their khata and receive payments.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          <Plus size={20} /> Add customer
        </button>
      </div>

      {error && <div className="alert alert-error" role="alert">{error} <button className="link-btn inline" onClick={load}>Try again</button></div>}
      {!customers && !error && <p className="muted center-pad">Loading…</p>}

      {customers && customers.length > 0 && (
        <>
          <div className="filters">
            <label className="search">
              <Search size={18} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or phone" aria-label="Search customers" />
            </label>
            <label className="field compact">
              <span>Sort by</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="name">Name (A to Z)</option>
                <option value="balance">Who owes the most</option>
              </select>
            </label>
          </div>
          <div className="totals-strip">
            <span><b>{customers.length}</b> customer{customers.length === 1 ? '' : 's'}</span>
            <span><b>{fmtMoney(totalDue)}</b> to collect</span>
          </div>
        </>
      )}

      {customers && customers.length === 0 && (
        <div className="card empty">
          <p><b>No customers yet.</b></p>
          <p className="muted">Add your first customer. You need one before you can record a sale.</p>
          <button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={20} /> Add customer</button>
        </div>
      )}

      {customers && customers.length > 0 && list.length === 0 && (
        <div className="card empty"><p className="muted">No customer matches "{q}".</p></div>
      )}

      <div className="grid customers">
        {list.map((c) => (
          <Link key={c._id} to={`/customers/${c._id}`} className="card customer-card">
            <div className="cc-top">
              <b>{c.name}</b>
              <ChevronRight size={20} className="muted" />
            </div>
            {c.phone && <div className="muted small"><Phone size={14} /> {c.phone}</div>}
            <div className="cc-bottom">
              <div>
                <span className="muted small">{c.balance > 0 ? 'Owes you' : c.balance < 0 ? 'Paid extra' : 'Balance'}</span>
                <div className={`cc-amount ${c.balance > 0 ? 'due' : 'clear'}`}>{c.balance === 0 ? 'All clear' : fmtMoney(Math.abs(c.balance))}</div>
              </div>
              <div className="right">
                <span className="muted small">Total sold</span>
                <div>{fmtKg(c.totalKg)}</div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {adding && (
        <CustomerForm
          onClose={() => setAdding(false)}
          onSaved={(c) => {
            setAdding(false);
            toast(`${c.name} added.`);
            navigate(`/customers/${c._id}`);
          }}
        />
      )}
    </div>
  );
}
