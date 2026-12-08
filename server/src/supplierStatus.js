const { Purchase, SupplierPayment } = require('./models');
const { round2, round3 } = require('./utils');

// Suppliers are matched by name, ignoring capital letters and extra spaces
const keyOf = (name) => String(name || '').trim().toLowerCase();

/**
 * Works out, for one company, how much is still to be given to each supplier.
 *
 * - Supplier balance = total bought - total paid (positive means you owe them).
 * - To show each purchase as Paid / Part paid / Pending, a supplier's payments are applied to their
 *   purchases oldest first (same way a khata is read). This is only for display; nothing is stored,
 *   so editing or deleting any entry can never leave the numbers out of sync.
 */
async function supplierStatus(owner) {
  const [purchases, payments] = await Promise.all([
    Purchase.find({ owner }).sort({ date: 1, createdAt: 1 }).lean(),
    SupplierPayment.find({ owner }).sort({ date: 1, createdAt: 1 }).lean(),
  ]);

  const suppliers = new Map();
  const ensure = (name) => {
    const key = keyOf(name);
    if (!suppliers.has(key)) {
      suppliers.set(key, { key, name: String(name).trim(), totalPurchases: 0, totalKg: 0, totalPaid: 0, balance: 0, purchaseCount: 0 });
    }
    return suppliers.get(key);
  };

  const pool = new Map(); // money paid per supplier, used up as purchases are filled oldest first
  payments.forEach((p) => {
    const s = ensure(p.supplierName);
    s.totalPaid += p.amount;
    pool.set(s.key, (pool.get(s.key) || 0) + p.amount);
  });

  const byPurchase = new Map();
  purchases.forEach((p) => {
    const s = ensure(p.supplierName);
    s.name = String(p.supplierName).trim(); // latest spelling wins
    s.totalPurchases += p.totalAmount;
    s.totalKg += p.weightKg;
    s.purchaseCount += 1;

    const available = pool.get(s.key) || 0;
    const paid = Math.min(available, p.totalAmount);
    pool.set(s.key, available - paid);
    byPurchase.set(String(p._id), { paid: round2(paid), pending: round2(p.totalAmount - paid) });
  });

  suppliers.forEach((s) => {
    s.totalPurchases = round2(s.totalPurchases);
    s.totalPaid = round2(s.totalPaid);
    s.totalKg = round3(s.totalKg);
    s.balance = round2(s.totalPurchases - s.totalPaid);
  });

  return { suppliers, byPurchase, purchases, payments };
}

const summaryOf = (status, key) => {
  const s = status.suppliers.get(key);
  return s
    ? { totalPurchases: s.totalPurchases, totalPaid: s.totalPaid, totalKg: s.totalKg, balance: s.balance }
    : { totalPurchases: 0, totalPaid: 0, totalKg: 0, balance: 0 };
};

module.exports = { keyOf, supplierStatus, summaryOf };
