const mongoose = require('mongoose');
const { Schema } = mongoose;

// Ways money can change hands (customer payments and supplier payments)
const PAYMENT_MODES = ['Cash', 'Bank', 'UPI', 'Hawala', 'Cheque', 'Other'];

// Every business record belongs to one company account. All queries filter on this field,
// which is what keeps each company's data completely separate.
const ownerField = () => ({ type: Schema.Types.ObjectId, ref: 'User', required: true, index: true });

// A company login. Simple username + password, no email needed.
const userSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    companyName: { type: String, required: true, trim: true },
    ownerName: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

// Live stock + settings, one document per company
const settingsSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    totalRawMaterialKg: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 500, min: 0 },
  },
  { timestamps: true }
);

const purchaseSchema = new Schema(
  {
    owner: ownerField(),
    supplierName: { type: String, required: true, trim: true },
    date: { type: Date, required: true, default: Date.now },
    weightKg: { type: Number, required: true, min: 0.001 },
    rate: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    // Tax / extra / round-off. Can be negative. totalAmount already includes it.
    adjustment: { type: Number, default: 0 },
    adjustmentNote: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);
purchaseSchema.index({ date: -1 });
purchaseSchema.index({ supplierName: 1 });

const customerSchema = new Schema(
  {
    owner: ownerField(),
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

const saleSchema = new Schema(
  {
    owner: ownerField(),
    customer: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    date: { type: Date, required: true, default: Date.now },
    granuleType: { type: String, required: true, trim: true },
    weightKg: { type: Number, required: true, min: 0.001 },
    ratePerKg: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    // Tax / extra / round-off. Can be negative. totalAmount already includes it.
    adjustment: { type: Number, default: 0 },
    adjustmentNote: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);
saleSchema.index({ date: -1 });

const paymentSchema = new Schema(
  {
    owner: ownerField(),
    customer: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    date: { type: Date, required: true, default: Date.now },
    amount: { type: Number, required: true, min: 0.01 },
    mode: { type: String, enum: PAYMENT_MODES, default: 'Cash' },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);
paymentSchema.index({ date: -1 });

// Money paid to a supplier. Matched to purchases by supplier name (case-insensitive).
// `purchase` is set when the money was paid at the time of buying, so it is removed with that purchase.
const supplierPaymentSchema = new Schema(
  {
    owner: ownerField(),
    supplierName: { type: String, required: true, trim: true },
    purchase: { type: Schema.Types.ObjectId, ref: 'Purchase', default: null, index: true },
    date: { type: Date, required: true, default: Date.now },
    amount: { type: Number, required: true, min: 0.01 },
    mode: { type: String, enum: PAYMENT_MODES, default: 'Cash' },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);
supplierPaymentSchema.index({ date: -1 });

// Washing / extrusion / moisture loss, so digital stock matches physical stock
const lossSchema = new Schema(
  {
    owner: ownerField(),
    date: { type: Date, required: true, default: Date.now },
    weightKg: { type: Number, required: true, min: 0.001 },
    reason: { type: String, trim: true, default: 'Processing loss' },
  },
  { timestamps: true }
);
lossSchema.index({ date: -1 });

module.exports = {
  User: mongoose.model('User', userSchema),
  Settings: mongoose.model('Settings', settingsSchema),
  Purchase: mongoose.model('Purchase', purchaseSchema),
  Customer: mongoose.model('Customer', customerSchema),
  Sale: mongoose.model('Sale', saleSchema),
  Payment: mongoose.model('Payment', paymentSchema),
  SupplierPayment: mongoose.model('SupplierPayment', supplierPaymentSchema),
  Loss: mongoose.model('Loss', lossSchema),
  PAYMENT_MODES,
};
