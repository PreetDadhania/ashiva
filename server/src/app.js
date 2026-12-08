const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

const auth = require('./auth');
const purchases = require('./routes/purchases');
const customers = require('./routes/customers');
const sales = require('./routes/sales');
const payments = require('./routes/payments');
const suppliers = require('./routes/suppliers');
const dashboard = require('./routes/dashboard');

function createApp() {
  const app = express();
  app.set('trust proxy', 1); // behind Render's proxy, so rate limits see the real visitor address
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }));
  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', auth.router);

  // Everything below needs a valid login cookie
  app.use('/api', auth.requireAuth);
  app.use('/api/purchases', purchases);
  app.use('/api/customers', customers);
  app.use('/api/sales', sales);
  app.use('/api/payments', payments);
  app.use('/api/suppliers', suppliers);
  app.use('/api', dashboard); // /dashboard, /settings, /losses

  // If the website has been built (client/dist), serve it from this same server. One address for the
  // site and the API means the login cookie always works, including on iPhones.
  const dist = path.join(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((req, res) => res.status(404).json({ message: 'Route not found' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(', ') });
    }
    if (err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ message: `Invalid ${err.path}` });
    }
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ message: status === 500 ? 'Server error' : err.message });
  });

  return app;
}

module.exports = { createApp };
