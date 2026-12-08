const express = require('express');
const { Settings, Purchase, Sale, Loss, Customer, Payment } = require('../models');
const {
  HttpError, ah, round2, round3, toNumber, toDate, requireId, oid,
  adjustStock, rollbackStock, customerTotals,
} = require('../utils');
const { supplierStatus } = require('../supplierStatus');

const router = express.Router();

// Month window from ?month=YYYY-MM (defaults to the current month, server local time)
function monthWindow(month) {
  let y;
  let m;
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    [y, m] = month.split('-').map(Number);
    m -= 1;
  } else {
    const now = new Date();
    y = now.getFullYear();
    m = now.getMonth();
  }
  return { start: new Date(y, m, 1), end: new Date(y, m + 1, 1), label: `${y}-${String(m + 1).padStart(2, '0')}` };
}

const sumKg = async (Model, owner, start, end) => {
  const r = await Model.aggregate([
    { $match: { owner: oid(owner), date: { $gte: start, $lt: end } } },
    { $group: { _id: null, kg: { $sum: '$weightKg' } } },
  ]);
  return round3(r[0] ? r[0].kg : 0);
};

// GET /api/dashboard
router.get(
  '/dashboard',
  ah(async (req, res) => {
    const owner = req.owner;
    const { start, end, label } = monthWindow(req.query.month);
    const settings = (await Settings.findOne({ owner })) || { totalRawMaterialKg: 0, lowStockThreshold: 500 };
    const [purchasedKg, soldKg, lossKg, totals, purchaseCount, customerCount, saleCount, paymentCount] =
      await Promise.all([
        sumKg(Purchase, owner, start, end),
        sumKg(Sale, owner, start, end),
        sumKg(Loss, owner, start, end),
        customerTotals(owner),
        Purchase.countDocuments({ owner }),
        Customer.countDocuments({ owner }),
        Sale.countDocuments({ owner }),
        Payment.countDocuments({ owner }),
      ]);

    let marketOutstanding = 0;
    totals.forEach((t) => {
      marketOutstanding += t.balance;
    });

    // Money still to be given to suppliers (only suppliers we actually owe)
    const supplierStat = await supplierStatus(owner);
    let payableToSuppliers = 0;
    supplierStat.suppliers.forEach((sup) => {
      if (sup.balance > 0) payableToSuppliers += sup.balance;
    });

    res.json({
      stock: {
        totalRawMaterialKg: round3(settings.totalRawMaterialKg),
        lowStockThreshold: settings.lowStockThreshold,
        isLow: settings.totalRawMaterialKg < settings.lowStockThreshold,
      },
      marketOutstanding: round2(marketOutstanding),
      payableToSuppliers: round2(payableToSuppliers),
      month: { label, purchasedKg, soldKg, lossKg },
      // Used by the frontend "getting started" checklist for new users
      setup: { purchases: purchaseCount, customers: customerCount, sales: saleCount, payments: paymentCount },
    });
  })
);

// PUT /api/settings  { lowStockThreshold }
router.put(
  '/settings',
  ah(async (req, res) => {
    const threshold = toNumber(req.body.lowStockThreshold, 'Low stock threshold');
    if (threshold < 0) throw new HttpError(400, 'Threshold cannot be negative');
    const settings = await Settings.findOneAndUpdate(
      { owner: req.owner },
      { $set: { lowStockThreshold: threshold } },
      { upsert: true, new: true }
    );
    res.json({ settings });
  })
);

// ---- Production / washing loss: stock -= loss ----
router.get(
  '/losses',
  ah(async (req, res) => {
    res.json({ losses: await Loss.find({ owner: req.owner }).sort({ date: -1, createdAt: -1 }) });
  })
);

router.post(
  '/losses',
  ah(async (req, res) => {
    const owner = req.owner;
    const weightKg = round3(toNumber(req.body.weightKg, 'Weight'));
    if (weightKg <= 0) throw new HttpError(400, 'Weight must be greater than 0');
    const settings = await adjustStock(owner, -weightKg, 'Loss is more than the stock available');
    try {
      const loss = await Loss.create({
        owner,
        weightKg,
        date: toDate(req.body.date),
        reason: req.body.reason ? String(req.body.reason).trim() : 'Processing loss',
      });
      res.status(201).json({ loss, stockKg: settings.totalRawMaterialKg });
    } catch (e) {
      await rollbackStock(owner, weightKg);
      throw e;
    }
  })
);

router.delete(
  '/losses/:id',
  ah(async (req, res) => {
    const owner = req.owner;
    requireId(req.params.id);
    const loss = await Loss.findOne({ _id: req.params.id, owner });
    if (!loss) throw new HttpError(404, 'Loss entry not found');
    const settings = await adjustStock(owner, loss.weightKg);
    await loss.deleteOne();
    res.json({ ok: true, stockKg: settings.totalRawMaterialKg });
  })
);

module.exports = router;
