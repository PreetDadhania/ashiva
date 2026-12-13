const { Settings, Sale, Payment } = require('./models');
const mongoose = require('mongoose');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wrap async route handlers so thrown errors reach the error middleware
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const round3 = (n) => Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const toNumber = (v, field) => {
  const n = Number(v);
  if (v === '' || v === null || v === undefined || Number.isNaN(n)) {
    throw new HttpError(400, `${field} must be a number`);
  }
  return n;
};

const toDate = (v, field = 'date') => {
  if (!v) return new Date();
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `${field} is not a valid date`);
  return d;
};

const requireId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'Invalid id');
  return id;
};

// Aggregation pipelines do not cast ids for us, so convert explicitly
const oid = (id) => new mongoose.Types.ObjectId(String(id));

/**
 * Atomically change a company's live stock by `deltaKg` (positive = add, negative = remove).
 * Removal is guarded in the query itself, so stock can never go negative even
 * with concurrent requests. Returns the updated settings doc, or throws 400.
 */
async function adjustStock(owner, deltaKg, failMessage = 'Insufficient stock') {
  const delta = round3(deltaKg);
  if (delta === 0) return Settings.findOne({ owner });

  if (delta > 0) {
    return Settings.findOneAndUpdate(
      { owner },
      { $inc: { totalRawMaterialKg: delta }, $setOnInsert: { lowStockThreshold: 500 } },
      { upsert: true, new: true }
    );
  }

  const updated = await Settings.findOneAndUpdate(
    { owner, totalRawMaterialKg: { $gte: -delta } },
    { $inc: { totalRawMaterialKg: delta } },
    { new: true }
  );
  if (!updated) {
    const current = await Settings.findOne({ owner });
    const available = current ? current.totalRawMaterialKg : 0;
    throw new HttpError(400, `${failMessage}. Available: ${available} kg, required: ${-delta} kg`);
  }
  return updated;
}

// Best-effort undo used when a DB write fails after stock was already changed
async function rollbackStock(owner, deltaKg) {
  try {
    const delta = round3(deltaKg);
    await Settings.findOneAndUpdate({ owner }, { $inc: { totalRawMaterialKg: delta } });
  } catch (e) {
    console.error('Stock rollback failed:', e.message);
  }
}

/**
 * Totals per customer for one company, derived from the sales and payments collections so the
 * balance can never drift out of sync with the ledger.
 * Returns Map<customerIdString, { totalSales, totalPaid, balance, totalKg }>
 */
async function customerTotals(owner, customerIds) {
  const match = { owner: oid(owner) };
  if (customerIds) match.customer = { $in: customerIds.map((id) => oid(id)) };
  const [sales, payments] = await Promise.all([
    Sale.aggregate([
      { $match: match },
      { $group: { _id: '$customer', totalSales: { $sum: '$totalAmount' }, totalKg: { $sum: '$weightKg' } } },
    ]),
    Payment.aggregate([{ $match: match }, { $group: { _id: '$customer', totalPaid: { $sum: '$amount' } } }]),
  ]);

  const map = new Map();
  const ensure = (id) => {
    const key = String(id);
    if (!map.has(key)) map.set(key, { totalSales: 0, totalPaid: 0, totalKg: 0, balance: 0 });
    return map.get(key);
  };
  sales.forEach((s) => {
    const t = ensure(s._id);
    t.totalSales = round2(s.totalSales);
    t.totalKg = round3(s.totalKg);
  });
  payments.forEach((p) => {
    ensure(p._id).totalPaid = round2(p.totalPaid);
  });
  map.forEach((t) => {
    t.balance = round2(t.totalSales - t.totalPaid);
  });
  return map;
}

const emptyTotals = () => ({ totalSales: 0, totalPaid: 0, totalKg: 0, balance: 0 });

/**
 * Tax / extra / round-off for a bill. The amount can be negative:
 * a bill of 8 with -3 entered becomes 5. The total is always worked out here, never trusted from the browser.
 */
function withAdjustment(body, subtotal) {
  const raw = body.adjustment;
  const adjustment = raw === undefined || raw === null || raw === '' ? 0 : round2(toNumber(raw, 'Tax / extra amount'));
  const totalAmount = round2(subtotal + adjustment);
  if (totalAmount < 0) throw new HttpError(400, 'The tax / extra amount makes the total less than zero');
  const adjustmentNote = adjustment === 0 ? '' : String(body.adjustmentNote || '').trim().slice(0, 40);
  return { adjustment, adjustmentNote, totalAmount };
}

// Short text for khata lines, e.g. " · +₹50 GST" or " · −₹3 round off"
function adjustmentText(adjustment, note) {
  const a = Number(adjustment) || 0;
  if (!a) return '';
  return ` · ${a > 0 ? '+' : '−'}₹${Math.abs(a)} ${note || (a > 0 ? 'extra' : 'less')}`;
}

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Builds a { $gte, $lte } date filter from ?from=YYYY-MM-DD&to=YYYY-MM-DD (inclusive days)
function dateRange(from, to) {
  const range = {};
  if (from) range.$gte = toDate(from, 'from');
  if (to) {
    const end = toDate(to, 'to');
    end.setHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return Object.keys(range).length ? range : null;
}

module.exports = {
  HttpError,
  ah,
  round2,
  round3,
  toNumber,
  toDate,
  requireId,
  oid,
  withAdjustment,
  adjustmentText,
  adjustStock,
  rollbackStock,
  customerTotals,
  emptyTotals,
  escapeRegex,
  dateRange,
};
