const express = require('express');
const { SupplierPayment, PAYMENT_MODES } = require('../models');
const { HttpError, ah, round2, toNumber, toDate, requireId, adjustmentText } = require('../utils');
const { keyOf, supplierStatus, summaryOf } = require('../supplierStatus');

const router = express.Router();

function parsePayment(body) {
  const amount = round2(toNumber(body.amount, 'Amount'));
  if (amount <= 0) throw new HttpError(400, 'Amount must be greater than 0');
  const mode = body.mode || 'Cash';
  if (!PAYMENT_MODES.includes(mode)) throw new HttpError(400, `Mode must be one of ${PAYMENT_MODES.join(', ')}`);
  return { amount, mode, date: toDate(body.date), notes: body.notes ? String(body.notes).trim() : '' };
}

// All suppliers with what was bought, what was paid and what is still to be given
router.get(
  '/',
  ah(async (req, res) => {
    const status = await supplierStatus(req.owner);
    const suppliers = [...status.suppliers.values()].sort((a, b) => a.name.localeCompare(b.name));
    const totalPayable = suppliers.reduce((t, s) => t + Math.max(s.balance, 0), 0);
    res.json({ suppliers, totalPayable: round2(totalPayable) });
  })
);

// Supplier khata: GET /api/suppliers/ledger?key=<lowercase supplier name>
router.get(
  '/ledger',
  ah(async (req, res) => {
    const key = keyOf(req.query.key);
    if (!key) throw new HttpError(400, 'Supplier is required');
    const status = await supplierStatus(req.owner);
    const supplier = status.suppliers.get(key);
    if (!supplier) throw new HttpError(404, 'Supplier not found');

    const purchases = status.purchases.filter((p) => keyOf(p.supplierName) === key);
    const payments = status.payments.filter((p) => keyOf(p.supplierName) === key);

    const entries = [
      ...purchases.map((p) => ({
        type: 'purchase',
        id: p._id,
        date: p.date,
        createdAt: p.createdAt,
        description: `${p.weightKg} kg @ ₹${p.rate}/kg${adjustmentText(p.adjustment, p.adjustmentNote)}`,
        bought: p.totalAmount,
        paid: 0,
        record: { ...p, ...(status.byPurchase.get(String(p._id)) || {}) },
      })),
      ...payments.map((p) => ({
        type: 'payment',
        id: p._id,
        date: p.date,
        createdAt: p.createdAt,
        description: `Paid by ${p.mode}${p.purchase ? ' (with purchase)' : ''}`,
        bought: 0,
        paid: p.amount,
        record: p,
      })),
    ].sort((a, b) => new Date(a.date) - new Date(b.date) || new Date(a.createdAt) - new Date(b.createdAt));

    let running = 0;
    const timeline = entries.map((e) => {
      running = round2(running + e.bought - e.paid);
      return { ...e, balance: running };
    });

    res.json({ supplier: { key: supplier.key, name: supplier.name }, summary: summaryOf(status, key), timeline });
  })
);

// Pay a supplier (any amount). Pending balance drops automatically.
router.post(
  '/payments',
  ah(async (req, res) => {
    const owner = req.owner;
    const name = String(req.body.supplierName || '').trim();
    if (!name) throw new HttpError(400, 'Supplier name is required');
    const data = parsePayment(req.body);

    // Reuse the supplier's existing spelling so the payment lands in the same khata
    const before = await supplierStatus(owner);
    const canonical = before.suppliers.get(keyOf(name));
    const payment = await SupplierPayment.create({ ...data, owner, supplierName: canonical ? canonical.name : name });

    const after = await supplierStatus(owner);
    res.status(201).json({ payment, summary: summaryOf(after, keyOf(payment.supplierName)) });
  })
);

router.put(
  '/payments/:id',
  ah(async (req, res) => {
    const owner = req.owner;
    requireId(req.params.id);
    const payment = await SupplierPayment.findOne({ _id: req.params.id, owner });
    if (!payment) throw new HttpError(404, 'Payment not found');
    Object.assign(payment, parsePayment(req.body));
    await payment.save();
    const status = await supplierStatus(owner);
    res.json({ payment, summary: summaryOf(status, keyOf(payment.supplierName)) });
  })
);

router.delete(
  '/payments/:id',
  ah(async (req, res) => {
    const owner = req.owner;
    requireId(req.params.id);
    const payment = await SupplierPayment.findOne({ _id: req.params.id, owner });
    if (!payment) throw new HttpError(404, 'Payment not found');
    await payment.deleteOne();
    const status = await supplierStatus(owner);
    res.json({ ok: true, summary: summaryOf(status, keyOf(payment.supplierName)) });
  })
);

module.exports = router;
