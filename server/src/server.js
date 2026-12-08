require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { createApp } = require('./app');

const required = ['MONGO_URI', 'JWT_SECRET'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing env vars: ${missing.join(', ')} (copy .env.example to .env)`);
  process.exit(1);
}

const PORT = process.env.PORT || 5000;

/**
 * One-time upgrade for data created before company accounts existed.
 * Records with no owner are moved into the account named by ADMIN_USERNAME / ADMIN_PASSWORD
 * (the old login from .env), so nothing is lost. Does nothing on a fresh database.
 */
async function adoptLegacyData() {
  const { User, Settings, Purchase, Customer, Sale, Payment, SupplierPayment, Loss } = require('./models');
  const collections = [Purchase, Customer, Sale, Payment, SupplierPayment, Loss];
  const noOwner = { owner: { $exists: false } };

  const legacySettings = await Settings.collection.findOne({ _id: 'main' });
  let found = Boolean(legacySettings);
  for (const M of collections) {
    if (!found && (await M.collection.findOne(noOwner))) found = true;
  }
  if (!found) return;

  const username = String(process.env.ADMIN_USERNAME || '').trim().toLowerCase();
  if (!username || !process.env.ADMIN_PASSWORD) {
    console.warn(
      'Found old data that has no company account yet. Set ADMIN_USERNAME and ADMIN_PASSWORD in .env ' +
        '(your previous login) and restart once, so it can be moved into that account.'
    );
    return;
  }

  let user = await User.findOne({ username });
  if (!user) {
    user = await User.create({
      username,
      passwordHash: bcrypt.hashSync(String(process.env.ADMIN_PASSWORD), 10),
      companyName: process.env.COMPANY_NAME || 'Ashirwad Industries',
      ownerName: String(process.env.ADMIN_USERNAME).trim(),
    });
  }

  for (const M of collections) {
    await M.collection.updateMany(noOwner, { $set: { owner: user._id } });
  }

  if (legacySettings) {
    const already = await Settings.collection.findOne({ owner: user._id });
    await Settings.collection.deleteOne({ _id: 'main' });
    if (!already) {
      const now = new Date();
      await Settings.collection.insertOne({
        owner: user._id,
        totalRawMaterialKg: Number(legacySettings.totalRawMaterialKg) || 0,
        lowStockThreshold: legacySettings.lowStockThreshold ?? 500,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  console.log(`Existing data was moved into the account "${username}".`);
}

mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    await adoptLegacyData();
    createApp().listen(PORT, () => console.log(`API running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Startup failed:', err.message);
    process.exit(1);
  });
