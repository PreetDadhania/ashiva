const express = require('express');
const { Payment, Customer, PAYMENT_MODES: MODES } = require('../models');
const { HttpError, ah, round2, toNumber, toDate, requireId, customerTotals, emptyTotals } = require('../utils');

const router = express.Router();

function parseBody(body) {
  const amount = round2(toNumber(body.amount, 'Amount'));
  if (amount <= 0) throw new HttpError(400, 'Amount must be greater than 0');
  const mode = body.mode || 'Cash';
  if (!MODES.includes(mode)) throw new HttpError(400, `Mode must be one of ${MODES.join(', ')}`);
  return { amount, mode, date: toDate(body.date), notes: body.notes ? String(body.notes).trim() : '' };
}

async function balanceFor(owner, customerId) {
  const totals = await customerTotals(owner, [customerId]);
  return totals.get(String(customerId)) || emptyTotals();
}

router.get(
  '/',
  ah(async (req, res) => {
    const filter = { owner: req.owner };
    if (req.query.customer) filter.customer = requireId(req.query.customer);
    const payments = await Payment.find(filter).populate('customer', 'name').sort({ date: -1, createdAt: -1 });
    res.json({ payments });
  })
);

// Record payment: balance due drops automatically (derived from ledger)
router.post(
  '/',
  ah(async (req, res) => {
    const owner = req.owner;
    const customerId = requireId(req.body.customer);
    if (!(await Customer.findOne({ _id: customerId, owner }))) throw new HttpError(404, 'Customer not found');
    const payment = await Payment.create({ ...parseBody(req.body), customer: customerId, owner });
    res.status(201).json({ payment, summary: await balanceFor(owner, customerId) });
  })
);

router.put(
  '/:id',
  ah(async (req, res) => {
    const owner = req.owner;
    requireId(req.params.id);
    const payment = await Payment.findOne({ _id: req.params.id, owner });
    if (!payment) throw new HttpError(404, 'Payment not found');
    Object.assign(payment, parseBody(req.body));
    await payment.save();
    res.json({ payment, summary: await balanceFor(owner, payment.customer) });
  })
);

router.delete(
  '/:id',
  ah(async (req, res) => {
    const owner = req.owner;
    requireId(req.params.id);
    const payment = await Payment.findOne({ _id: req.params.id, owner });
    if (!payment) throw new HttpError(404, 'Payment not found');
    await payment.deleteOne();
    res.json({ ok: true, summary: await balanceFor(owner, payment.customer) });
  })
);

module.exports = router;
