import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function HelpModal({ onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="How this app works" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>How this app works</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close help">
            <X size={22} />
          </button>
        </div>

        <ol className="help-steps">
          <li>
            <b>Buy scrape.</b> When you buy plastic waste from a supplier, add it under <i>Buy Scrape</i>. Your stock goes <b>up</b>.
          </li>
          <li>
            <b>Add your customers.</b> Create each party once under <i>Customers</i> before you sell to them.
          </li>
          <li>
            <b>Sell granules.</b> Pick the customer, enter kg and rate. The total is calculated for you, your stock goes <b>down</b>, and the customer's balance goes <b>up</b>.
          </li>
          <li>
            <b>Receive payment.</b> Open the customer and tap <i>Receive Payment</i>. Their balance goes <b>down</b>.
          </li>
          <li>
            <b>Wastage.</b> Washing and melting always lose some weight. Log it under <i>Wastage</i> so the app matches the bags in your godown.
          </li>
        </ol>

        <div className="alert alert-info">
          Made a mistake? You can edit or delete any entry. Stock and balances fix themselves automatically.
        </div>

        <button className="btn btn-primary btn-block" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}
