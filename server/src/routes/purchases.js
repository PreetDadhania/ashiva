const express = require('express');
const { Purchase, SupplierPayment, PAYMENT_MODES } = require('../models');
const {
  HttpError, ah, round2, round3, toNumber, toDate, requireId, withAdjustment,
  adjustStock, rollbackStock, escapeRegex, dateRange,
} = require('../utils');
const { keyOf, supplierStatus } = require('../supplierStatus');

const router = express.Router();

function parseBody(body) {
  const supplierName = String(body.supplierName || '').trim();
  if (!supplierName) throw new HttpError(400, 'Supplier name is required');
  const weightKg = round3(toNumber(body.weightKg, 'Weight'));
  const rate = toNumber(body.rate, 'Rate');
  if (weightKg <= 0) throw new HttpError(400, 'Weight must be greater than 0');
  if (rate < 0) throw new HttpError(400, 'Rate cannot be negative');
  return {
    supplierName,
    date: toDate(body.date),
    weightKg,
    rate,
    ...withAdjustment(body, round2(weightKg * rate)),
    notes: body.notes ? String(body.notes).trim() : '',
  };
}

// Optional "paid now" part of a new purchase. Whatever is not paid stays pending for the supplier.
function parsePaidNow(body, totalAmount) {
  const paidAmount = body.paidAmount === undefined || body.paidAmount === '' ? 0 : round2(toNumber(body.paidAmount, 'Amount paid'));
  if (paidAmount < 0) throw new HttpError(400, 'Amount paid cannot be negative');
  if (paidAmount > totalAmount) throw new HttpError(400, 'Amount paid cannot be more than the purchase total');
  const paymentMode = body.paymentMode || 'Cash';
  if (!PAYMENT_MODES.includes(paymentMode)) throw new HttpError(400, `Payment mode must be one of ${PAYMENT_MODES.join(', ')}`);
  return { paidAmount, paymentMode };
}

// GET /api/purchases?q=supplier&from=2026-12-01&to=2026-12-31
router.get(
  '/',
  ah(async (req, res) => {
    const owner = req.owner;
    const { q, from, to } = req.query;
    const filter = { owner };
    if (q) filter.supplierName = { $regex: escapeRegex(q), $options: 'i' };
    const range = dateRange(from, to);
    if (range) filter.date = range;

    const [found, status] = await Promise.all([
      Purchase.find(filter).sort({ date: -1, createdAt: -1 }),
      supplierStatus(owner),
    ]);

    const purchases = found.map((p) => {
      const o = p.toObject();
      const st = status.byPurchase.get(String(p._id)) || { paid: 0, pending: o.totalAmount };
      const sup = status.suppliers.get(keyOf(o.supplierName));
      return {
        ...o,
        supplierKey: keyOf(o.supplierName),
        paidAmount: st.paid,
        pendingAmount: st.pending,
        supplierBalance: sup ? sup.balance : 0, // everything still owed to this supplier
      };
    });

    const totals = purchases.reduce(
      (t, p) => ({ weightKg: t.weightKg + p.weightKg, amount: t.amount + p.totalAmount, pending: t.pending + p.pendingAmount }),
      { weightKg: 0, amount: 0, pending: 0 }
    );
    res.json({
      purchases,
      totals: {
        weightKg: round3(totals.weightKg),
        amount: round2(totals.amount),
        pending: round2(totals.pending),
        count: purchases.length,
      },
    });
  })
);

// Create: stock += weight, and optionally record what was paid to the supplier right now
router.post(
  '/',
  ah(async (req, res) => {
    const owner = req.owner;
    const data = parseBody(req.body);
    const { paidAmount, paymentMode } = parsePaidNow(req.body, data.totalAmount);

    const settings = await adjustStock(owner, data.weightKg);
    try {
      const purchase = await Purchase.create({ ...data, owner });
      if (paidAmount > 0) {
        try {
          await SupplierPayment.create({
            owner,
            supplierName: data.supplierName,
            purchase: purchase._id,
            amount: paidAmount,
            mode: paymentMode,
            date: data.date,
            notes: 'Paid with purchase',
          });
        } catch (e) {
          await purchase.deleteOne();
          throw e;
        }
      }
      res.status(201).json({
        purchase,
        stockKg: settings.totalRawMaterialKg,
        paidAmount,
        pendingAmount: round2(data.totalAmount - paidAmount),
      });
    } catch (e) {
      await rollbackStock(owner, -data.weightKg);
      throw e;
    }
  })
);

// Edit: stock += (newWeight - oldWeight); blocked if that would push stock below zero
router.put(
  '/:id',
  ah(async (req, res) => {
    const owner = req.owner;
    requireId(req.params.id);
    const existing = await Purchase.findOne({ _id: req.params.id, owner });
    if (!existing) throw new HttpError(404, 'Purchase not found');

    const data = parseBody(req.body);
    const diff = round3(data.weightKg - existing.weightKg);
    const settings = await adjustStock(owner, diff, 'Cannot reduce this purchase, stock would go negative');
    try {
      Object.assign(existing, data);
      await existing.save();
      // Keep the payments made with this purchase under the same supplier name
      await SupplierPayment.updateMany({ owner, purchase: existing._id }, { supplierName: data.supplierName });
      res.json({ purchase: existing, stockKg: settings.totalRawMaterialKg, stockChangeKg: diff });
    } catch (e) {
      await rollbackStock(owner, -diff);
      throw e;
    }
  })
);

// Delete: stock -= weight (blocked if it would go negative). Payments made with it are removed too.
router.delete(
  '/:id',
  ah(async (req, res) => {
    const owner = req.owner;
    requireId(req.params.id);
    const existing = await Purchase.findOne({ _id: req.params.id, owner });
    if (!existing) throw new HttpError(404, 'Purchase not found');

    const settings = await adjustStock(owner, -existing.weightKg, 'Cannot delete this purchase, stock would go negative');
    try {
      await existing.deleteOne();
      await SupplierPayment.deleteMany({ owner, purchase: existing._id });
      res.json({ ok: true, stockKg: settings.totalRawMaterialKg });
    } catch (e) {
      await rollbackStock(owner, existing.weightKg);
      throw e;
    }
  })
);

module.exports = router;
