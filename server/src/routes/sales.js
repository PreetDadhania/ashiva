const express = require('express');
const { Sale, Customer } = require('../models');
const {
  HttpError, ah, round2, round3, toNumber, toDate, requireId,
  adjustStock, rollbackStock, dateRange,
} = require('../utils');

const router = express.Router();

function parseBody(body) {
  const granuleType = String(body.granuleType || '').trim();
  if (!granuleType) throw new HttpError(400, 'Granule type is required');
  const weightKg = round3(toNumber(body.weightKg, 'Weight'));
  const ratePerKg = toNumber(body.ratePerKg, 'Rate per kg');
  if (weightKg <= 0) throw new HttpError(400, 'Weight must be greater than 0');
  if (ratePerKg < 0) throw new HttpError(400, 'Rate cannot be negative');
  return {
    granuleType,
    date: toDate(body.date),
    weightKg,
    ratePerKg,
    totalAmount: round2(weightKg * ratePerKg), // auto-calculated, client value ignored
    notes: body.notes ? String(body.notes).trim() : '',
  };
}

// GET /api/sales?customer=<id>&from=&to=
router.get(
  '/',
  ah(async (req, res) => {
    const { customer, from, to } = req.query;
    const filter = { owner: req.owner };
    if (customer) filter.customer = requireId(customer);
    const range = dateRange(from, to);
    if (range) filter.date = range;
    const sales = await Sale.find(filter).populate('customer', 'name').sort({ date: -1, createdAt: -1 });
    res.json({ sales });
  })
);

// Create: needs stock >= weight, stock -= weight. Customer balance is derived from the ledger.
router.post(
  '/',
  ah(async (req, res) => {
    const owner = req.owner;
    const customerId = requireId(req.body.customer);
    const customer = await Customer.findOne({ _id: customerId, owner });
    if (!customer) throw new HttpError(404, 'Customer not found');

    const data = parseBody(req.body);
    const settings = await adjustStock(owner, -data.weightKg, 'Insufficient stock for this sale');
    try {
      const sale = await Sale.create({ ...data, customer: customerId, owner });
      res.status(201).json({ sale, stockKg: settings.totalRawMaterialKg });
    } catch (e) {
      await rollbackStock(owner, data.weightKg);
      throw e;
    }
  })
);

// Edit: restore old weight, deduct new weight (net = old - new), re-total the amount.
router.put(
  '/:id',
  ah(async (req, res) => {
    const owner = req.owner;
    requireId(req.params.id);
    const existing = await Sale.findOne({ _id: req.params.id, owner });
    if (!existing) throw new HttpError(404, 'Sale not found');

    if (req.body.customer && String(req.body.customer) !== String(existing.customer)) {
      requireId(req.body.customer);
      if (!(await Customer.findOne({ _id: req.body.customer, owner }))) throw new HttpError(404, 'Customer not found');
      existing.customer = req.body.customer;
    }

    const data = parseBody(req.body);
    const stockChange = round3(existing.weightKg - data.weightKg); // + restores, - deducts more
    const settings = await adjustStock(owner, stockChange, 'Insufficient stock for this change');
    try {
      Object.assign(existing, data);
      await existing.save();
      res.json({ sale: existing, stockKg: settings.totalRawMaterialKg, stockChangeKg: stockChange });
    } catch (e) {
      await rollbackStock(owner, -stockChange);
      throw e;
    }
  })
);

// Delete: sold kg go back into stock; customer balance drops automatically.
router.delete(
  '/:id',
  ah(async (req, res) => {
    const owner = req.owner;
    requireId(req.params.id);
    const existing = await Sale.findOne({ _id: req.params.id, owner });
    if (!existing) throw new HttpError(404, 'Sale not found');

    const settings = await adjustStock(owner, existing.weightKg);
    try {
      await existing.deleteOne();
      res.json({ ok: true, stockKg: settings.totalRawMaterialKg });
    } catch (e) {
      await rollbackStock(owner, -existing.weightKg);
      throw e;
    }
  })
);

module.exports = router;
