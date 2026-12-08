import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Search } from 'lucide-react';
import { api } from '../api';
import { fmtKg, fmtMoney } from '../format';
import BuyTabs from '../components/BuyTabs';

export default function Suppliers() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('balance');

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await api.get('/suppliers'));
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const list = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    const out = data.suppliers.filter((s) => !term || s.name.toLowerCase().includes(term));
    return sort === 'balance' ? [...out].sort((a, b) => b.balance - a.balance) : out;
  }, [data, q, sort]);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Suppliers</h1>
          <p className="muted">The parties you buy waste from, and the money you still have to give them.</p>
        </div>
      </div>

      <BuyTabs active="suppliers" />

      {error && <div className="alert alert-error" role="alert">{error} <button className="link-btn inline" onClick={load}>Try again</button></div>}
      {!data && !error && <p className="muted center-pad">Loading…</p>}

      {data && data.suppliers.length === 0 && (
        <div className="card empty">
          <p><b>No suppliers yet.</b></p>
          <p className="muted">Suppliers appear here automatically when you add a purchase.</p>
          <Link to="/purchases" className="btn btn-primary">Go to Buy Scrape</Link>
        </div>
      )}

      {data && data.suppliers.length > 0 && (
        <>
          <div className="filters">
            <label className="search">
              <Search size={18} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search suppliers" aria-label="Search suppliers" />
            </label>
            <label className="field compact">
              <span>Sort by</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="balance">Most money to give</option>
                <option value="name">Name (A to Z)</option>
              </select>
            </label>
          </div>
          <div className="totals-strip">
            <span><b>{data.suppliers.length}</b> supplier{data.suppliers.length === 1 ? '' : 's'}</span>
            <span><b>{fmtMoney(data.totalPayable)}</b> to give in total</span>
          </div>
        </>
      )}

      <div className="grid customers">
        {list.map((s) => (
          <Link key={s.key} to={`/suppliers/${encodeURIComponent(s.key)}`} className="card customer-card">
            <div className="cc-top">
              <b>{s.name}</b>
              <ChevronRight size={20} className="muted" />
            </div>
            <div className="cc-bottom">
              <div>
                <span className="muted small">{s.balance > 0 ? 'You owe' : s.balance < 0 ? 'Paid extra' : 'Balance'}</span>
                <div className={`cc-amount ${s.balance > 0 ? 'due' : 'clear'}`}>{s.balance === 0 ? 'All clear' : fmtMoney(Math.abs(s.balance))}</div>
              </div>
              <div className="right">
                <span className="muted small">Total bought</span>
                <div>{fmtKg(s.totalKg)}</div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
