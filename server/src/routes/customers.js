const express = require('express');
const { Customer, Sale, Payment } = require('../models');
const { HttpError, ah, requireId, customerTotals, emptyTotals, escapeRegex, adjustmentText } = require('../utils');

const router = express.Router();

function parseBody(body) {
  const name = String(body.name || '').trim();
  if (!name) throw new HttpError(400, 'Customer name is required');
  return {
    name,
    phone: body.phone ? String(body.phone).trim() : '',
    address: body.address ? String(body.address).trim() : '',
    notes: body.notes ? String(body.notes).trim() : '',
  };
}

// List with totals + balance per customer
router.get(
  '/',
  ah(async (req, res) => {
    const owner = req.owner;
    const filter = { owner };
    if (req.query.q) filter.name = { $regex: escapeRegex(req.query.q), $options: 'i' };
    const customers = await Customer.find(filter).sort({ name: 1 }).lean();
    const totals = await customerTotals(owner);
    res.json({
      customers: customers.map((c) => ({ ...c, ...(totals.get(String(c._id)) || emptyTotals()) })),
    });
  })
);

router.post(
  '/',
  ah(async (req, res) => {
    const customer = await Customer.create({ ...parseBody(req.body), owner: req.owner });
    res.status(201).json({ customer });
  })
);

// Khata / ledger: header summary + chronological timeline (sales = debit, payments = credit)
router.get(
  '/:id',
  ah(async (req, res) => {
    const owner = req.owner;
    requireId(req.params.id);
    const customer = await Customer.findOne({ _id: req.params.id, owner }).lean();
    if (!customer) throw new HttpError(404, 'Customer not found');

    const [sales, payments, totals] = await Promise.all([
      Sale.find({ owner, customer: customer._id }).sort({ date: 1, createdAt: 1 }).lean(),
      Payment.find({ owner, customer: customer._id }).sort({ date: 1, createdAt: 1 }).lean(),
      customerTotals(owner, [customer._id]),
    ]);
    const summary = totals.get(String(customer._id)) || emptyTotals();

    const entries = [
      ...sales.map((s) => ({
        type: 'sale',
        id: s._id,
        date: s.date,
        createdAt: s.createdAt,
        description: `${s.granuleType} · ${s.weightKg} kg @ ${s.ratePerKg}/kg${adjustmentText(s.adjustment, s.adjustmentNote)}`,
        debit: s.totalAmount,
        credit: 0,
        record: s,
      })),
      ...payments.map((p) => ({
        type: 'payment',
        id: p._id,
        date: p.date,
        createdAt: p.createdAt,
        description: `Payment received (${p.mode})`,
        debit: 0,
        credit: p.amount,
        record: p,
      })),
    ].sort((a, b) => new Date(a.date) - new Date(b.date) || new Date(a.createdAt) - new Date(b.createdAt));

    // Running balance for the unified timeline
    let running = 0;
    const timeline = entries.map((e) => {
      running = Math.round((running + e.debit - e.credit) * 100) / 100;
      return { ...e, balance: running };
    });

    res.json({ customer, summary, timeline, sales, payments });
  })
);

router.put(
  '/:id',
  ah(async (req, res) => {
    requireId(req.params.id);
    const customer = await Customer.findOneAndUpdate({ _id: req.params.id, owner: req.owner }, parseBody(req.body), {
      new: true,
      runValidators: true,
    });
    if (!customer) throw new HttpError(404, 'Customer not found');
    res.json({ customer });
  })
);

// A customer with ledger history can't be deleted (would orphan sales/payments and break stock history)
router.delete(
  '/:id',
  ah(async (req, res) => {
    const owner = req.owner;
    requireId(req.params.id);
    const customer = await Customer.findOne({ _id: req.params.id, owner });
    if (!customer) throw new HttpError(404, 'Customer not found');
    const [salesCount, paymentsCount] = await Promise.all([
      Sale.countDocuments({ owner, customer: customer._id }),
      Payment.countDocuments({ owner, customer: customer._id }),
    ]);
    if (salesCount || paymentsCount) {
      throw new HttpError(400, 'This customer has sales or payments. Delete those entries first.');
    }
    await customer.deleteOne();
    res.json({ ok: true });
  })
);

module.exports = router;
