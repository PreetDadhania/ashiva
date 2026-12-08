import { Link } from 'react-router-dom';

// Switch between the purchase list and the suppliers (money to give) list
export default function BuyTabs({ active }) {
  return (
    <div className="tabs buy-tabs" role="tablist">
      <Link to="/suppliers" role="tab" aria-selected={active === 'suppliers'} className={active === 'suppliers' ? 'on' : ''}>
        Suppliers &amp; payments
      </Link>
      <Link to="/purchases" role="tab" aria-selected={active === 'purchases'} className={active === 'purchases' ? 'on' : ''}>
        Purchases
      </Link>
    </div>
  );
}
