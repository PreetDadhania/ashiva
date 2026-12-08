import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Check, ChevronRight, HandCoins, X } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { currentMonth, fmtKg, fmtMoney, fmtNum, greeting, monthLabel } from '../format';

const dismissKey = (id) => `gl_setup_dismissed_${id}`;
const readDismissed = (id) => {
  try {
    return localStorage.getItem(dismissKey(id)) === '1';
  } catch {
    return false;
  }
};

export default function Dashboard() {
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth());
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState(() => readDismissed(user.id));

  const [editingLevel, setEditingLevel] = useState(false);
  const [level, setLevel] = useState('');
  const [levelError, setLevelError] = useState('');
  const [savingLevel, setSavingLevel] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await api.get(`/dashboard?month=${month}`));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(dismissKey(user.id), '1');
    } catch {
      /* ignore */
    }
  };

  const saveLevel = async (e) => {
    e.preventDefault();
    setLevelError('');
    setSavingLevel(true);
    try {
      await api.put('/settings', { lowStockThreshold: level });
      setEditingLevel(false);
      await load();
    } catch (err) {
      setLevelError(err.message);
    } finally {
      setSavingLevel(false);
    }
  };

  if (loading) return <p className="muted center-pad">Loading your dashboard…</p>;
  if (error && !data) {
    return (
      <div className="alert alert-error" role="alert">
        {error} <button className="link-btn" onClick={load}>Try again</button>
      </div>
    );
  }

  const { stock, marketOutstanding, payableToSuppliers = 0, month: m, setup } = data;
  const stockEmpty = stock.totalRawMaterialKg <= 0;
  const maxKg = Math.max(m.purchasedKg, m.soldKg, 1);

  const steps = [
    { done: setup.purchases > 0, label: 'Add your first purchase of plastic waste', to: '/purchases' },
    { done: setup.customers > 0, label: 'Add a customer (party)', to: '/customers' },
    { done: setup.sales > 0, label: 'Record a sale of granules', to: '/sales' },
    { done: setup.payments > 0, label: 'Receive a payment from a customer', to: '/customers' },
  ];
  const allDone = steps.every((s) => s.done);
  const nextIndex = steps.findIndex((s) => !s.done);
  const showSetup = !dismissed && !allDone;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{greeting()} 👋</h1>
          <p className="muted">Here is how your business looks right now.</p>
        </div>
        <label className="month-pick">
          <span className="sr-only">Choose month</span>
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} max={currentMonth()} />
        </label>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {(stock.isLow || stockEmpty) && (
        <div className="alert alert-warn">
          <AlertTriangle size={22} />
          <div>
            <b>{stockEmpty ? 'You have no stock left.' : `Stock is running low: only ${fmtKg(stock.totalRawMaterialKg)} left.`}</b>
            <div>Time to buy more plastic waste.</div>
          </div>
          <Link to="/purchases" className="btn btn-small btn-warn">Buy scrape</Link>
        </div>
      )}

      {showSetup && (
        <section className="card setup-card">
          <div className="card-head">
            <h2>Get started in 4 easy steps</h2>
            <button className="icon-btn" onClick={dismiss} aria-label="Hide this guide">
              <X size={20} />
            </button>
          </div>
          <ol className="steps">
            {steps.map((s, i) => (
              <li key={s.label} className={s.done ? 'done' : i === nextIndex ? 'next' : ''}>
                <span className="step-dot">{s.done ? <Check size={16} /> : i + 1}</span>
                <span className="step-label">{s.label}</span>
                {!s.done && (
                  <Link to={s.to} className={`btn btn-small ${i === nextIndex ? 'btn-primary' : 'btn-ghost'}`}>
                    {i === nextIndex ? 'Start' : 'Open'} <ChevronRight size={16} />
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="grid stats">
        <section className="card stat">
          <div className="card-head">
            <h2>Stock in hand</h2>
            <span className={`badge ${stock.isLow ? 'badge-warn' : 'badge-ok'}`}>{stock.isLow ? 'Low' : 'OK'}</span>
          </div>
          <div className="big">{fmtNum(stock.totalRawMaterialKg)} <small>kg</small></div>
          <p className="hint">Plastic available to sell right now.</p>

          {editingLevel ? (
            <form className="inline-form" onSubmit={saveLevel}>
              <label className="field">
                <span>Warn me when stock is below (kg)</span>
                <input type="number" inputMode="decimal" min="0" step="any" value={level} onChange={(e) => setLevel(e.target.value)} required autoFocus />
              </label>
              {levelError && <div className="alert alert-error">{levelError}</div>}
              <div className="btn-row">
                <button className="btn btn-primary btn-small" disabled={savingLevel}>{savingLevel ? 'Saving…' : 'Save'}</button>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditingLevel(false)}>Cancel</button>
              </div>
            </form>
          ) : (
            <button
              className="link-btn"
              onClick={() => {
                setLevel(String(stock.lowStockThreshold));
                setEditingLevel(true);
              }}
            >
              Warning level: {fmtKg(stock.lowStockThreshold)} · Change
            </button>
          )}
        </section>

        <section className="card stat">
          <div className="card-head">
            <h2>Money to collect</h2>
          </div>
          <div className="big">{fmtMoney(marketOutstanding)}</div>
          <p className="hint">Total still pending from all your customers.</p>
          <Link to="/customers" className="link-btn">See who owes you <ChevronRight size={16} /></Link>
        </section>

        <section className="card stat">
          <div className="card-head">
            <h2>Money to give</h2>
          </div>
          <div className="big">{fmtMoney(payableToSuppliers)}</div>
          <p className="hint">Total still pending to your suppliers for waste you bought.</p>
          <Link to="/suppliers" className="link-btn">See who to pay <ChevronRight size={16} /></Link>
        </section>

        <section className="card stat">
          <div className="card-head">
            <h2>{monthLabel(m.label)}</h2>
          </div>
          <div className="bars">
            <div className="bar-row">
              <span>Bought</span>
              <div className="bar"><i className="bar-buy" style={{ width: `${(m.purchasedKg / maxKg) * 100}%` }} /></div>
              <b>{fmtKg(m.purchasedKg)}</b>
            </div>
            <div className="bar-row">
              <span>Sold</span>
              <div className="bar"><i className="bar-sell" style={{ width: `${(m.soldKg / maxKg) * 100}%` }} /></div>
              <b>{fmtKg(m.soldKg)}</b>
            </div>
          </div>
          {m.lossKg > 0 && <p className="hint">Wastage this month: {fmtKg(m.lossKg)}</p>}
          <p className="hint">Waste bought vs granules sold this month.</p>
        </section>
      </div>

      <h2 className="section-title">What do you want to do?</h2>
      <div className="grid actions">
        <Link to="/purchases" className="action">
          <span className="action-icon buy"><ArrowDownToLine size={26} /></span>
          <b>Buy scrape</b>
          <span>Add plastic waste you bought</span>
        </Link>
        <Link to="/sales" className="action">
          <span className="action-icon sell"><ArrowUpFromLine size={26} /></span>
          <b>Sell granules</b>
          <span>Make a sale to a customer</span>
        </Link>
        <Link to="/customers" className="action">
          <span className="action-icon pay"><HandCoins size={26} /></span>
          <b>Receive payment</b>
          <span>Open a customer to record money</span>
        </Link>
      </div>
    </div>
  );
}
