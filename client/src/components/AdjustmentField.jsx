import { useState } from 'react';
import { fmtMoney } from '../format';
import { round2 } from '../dates';
import './AdjustmentField.css';

// Optional tax / extra / round-off. Amount may be negative (8 with -3 becomes 5).
// Empty = no adjustment. Parent keeps `adjustment` and `note` as strings.
export default function AdjustmentField({ subtotal, adjustment, setAdjustment, note, setNote }) {
  const [pct, setPct] = useState('');
  const adj = Number(adjustment) || 0;

  const applyPct = (v) => {
    setPct(v);
    const n = Number(v);
    if (!v || !n) return;
    setAdjustment(String(round2((subtotal * n) / 100)));
    if (!note) setNote('Tax');
  };
  // Make the final total a whole rupee, keeping any adjustment already typed
  const roundOff = () => {
    const current = round2(subtotal + adj);
    const diff = round2(Math.round(current) - current);
    if (diff === 0) return;
    setAdjustment(String(round2(adj + diff)));
    if (!note) setNote('Round off');
  };
  const clear = () => { setAdjustment(''); setNote(''); setPct(''); };

  return (
    <details className="adj-box" open={adj !== 0}>
      <summary>
        Tax / extra / round off <small>(optional)</small>
      </summary>
      <div className="form-grid">
        <label className="field">
          <span>Amount (₹)</span>
          <input type="number" inputMode="decimal" step="any" value={adjustment} onChange={(e) => setAdjustment(e.target.value)} placeholder="e.g. 50 or -3" />
        </label>
        <label className="field">
          <span>Label</span>
          <input value={note} maxLength={40} onChange={(e) => setNote(e.target.value)} placeholder="e.g. GST, round off" />
        </label>
      </div>
      <p className="hint">Use a minus sign to reduce the total. Example: total 8, enter -3, final total 5.</p>
      <div className="chips">
        <label className="field compact" style={{ margin: 0 }}>
          <span>Tax %</span>
          <input type="number" inputMode="decimal" min="0" step="any" value={pct} onChange={(e) => applyPct(e.target.value)} placeholder="e.g. 5" style={{ width: 90 }} />
        </label>
        <button type="button" className="chip" onClick={roundOff}>Round to whole ₹</button>
        {(adjustment !== '' || note) && <button type="button" className="chip" onClick={clear}>Remove</button>}
      </div>
      {adj !== 0 && (
        <div className="adj-lines" style={{ marginTop: 10 }}>
          <div><span>Amount before</span><span>{fmtMoney(subtotal)}</span></div>
          <div><span>{note || (adj > 0 ? 'Extra' : 'Less')}</span><span>{adj > 0 ? '+' : '−'}{fmtMoney(Math.abs(adj))}</span></div>
        </div>
      )}
    </details>
  );
}
