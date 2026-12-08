const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { User, Settings } = require('./models');
const { HttpError, ah } = require('./utils');

const router = express.Router();
const COOKIE = 'gl_token';
const SESSION_DAYS = 30;

const cookieOptions = () => {
  const secure = process.env.COOKIE_SECURE === 'true';
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  };
};

const publicUser = (u) => ({
  id: String(u._id),
  username: u.username,
  companyName: u.companyName,
  ownerName: u.ownerName,
  phone: u.phone || '',
  address: u.address || '',
});

const startSession = (res, user) => {
  const token = jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: `${SESSION_DAYS}d` });
  res.cookie(COOKIE, token, cookieOptions());
};

// ---- Tiny in-memory rate limit (stops password guessing and sign-up spam) ----
const buckets = new Map();
const isBlocked = (key, max) => {
  const b = buckets.get(key);
  return Boolean(b && b.resetAt > Date.now() && b.count >= max);
};
const addHit = (key, windowMs) => {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || b.resetAt <= now) b = { count: 0, resetAt: now + windowMs };
  b.count += 1;
  buckets.set(key, b);
  if (buckets.size > 5000) {
    buckets.forEach((v, k) => v.resetAt <= now && buckets.delete(k));
  }
};
const clearHits = (key) => buckets.delete(key);

// Used so a wrong username takes as long to answer as a wrong password
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

// ---- Input checks, in plain language ----
const USERNAME_RE = /^[a-z0-9._]{3,30}$/;

function text(value, label, { max, required = true } = {}) {
  const v = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (required && !v) throw new HttpError(400, `${label} is required`);
  if (v.length > max) throw new HttpError(400, `${label} is too long (maximum ${max} letters)`);
  return v;
}

function checkPassword(password, label = 'Password') {
  const p = String(password ?? '');
  if (p.length < 6) throw new HttpError(400, `${label} must be at least 6 characters`);
  if (p.length > 72) throw new HttpError(400, `${label} must be 72 characters or fewer`);
  return p;
}

// ---- Sign in / sign up ----

// Lets the login screen know whether to show the "Create account" link
router.get('/config', (req, res) => {
  res.json({ signupOpen: process.env.ALLOW_SIGNUP !== 'false' });
});

// First-time sign up for a company. No email, no verification: you are signed in straight away.
router.post(
  '/register',
  ah(async (req, res) => {
    if (process.env.ALLOW_SIGNUP === 'false') {
      throw new HttpError(403, 'New sign-ups are turned off. Please contact the administrator.');
    }
    const ipKey = `reg:${req.ip}`;
    if (isBlocked(ipKey, 10)) throw new HttpError(429, 'Too many accounts were created from this device. Please try again later.');

    const body = req.body || {};
    const companyName = text(body.companyName, 'Company name', { max: 80 });
    const ownerName = text(body.ownerName, 'Your name', { max: 60 });
    const phone = text(body.phone, 'Phone number', { max: 30, required: false });
    const username = String(body.username ?? '').trim().toLowerCase();
    if (!USERNAME_RE.test(username)) {
      throw new HttpError(400, 'Username must be 3 to 30 characters: small letters, numbers, dot (.) or underscore (_) only');
    }
    const password = checkPassword(body.password);

    if (await User.exists({ username })) {
      throw new HttpError(409, 'This username is already taken. Please choose another one.');
    }

    addHit(ipKey, 60 * 60 * 1000);
    let user;
    try {
      user = await User.create({ username, passwordHash: await bcrypt.hash(password, 10), companyName, ownerName, phone });
    } catch (e) {
      if (e && e.code === 11000) throw new HttpError(409, 'This username is already taken. Please choose another one.');
      throw e;
    }
    await Settings.create({ owner: user._id });

    startSession(res, user);
    res.status(201).json(publicUser(user));
  })
);

router.post(
  '/login',
  ah(async (req, res) => {
    const username = String((req.body && req.body.username) ?? '').trim().toLowerCase();
    const password = String((req.body && req.body.password) ?? '');
    const key = `login:${req.ip}:${username}`;
    if (isBlocked(key, 8)) {
      throw new HttpError(429, 'Too many wrong attempts. Please wait a few minutes and try again.');
    }

    const user = username ? await User.findOne({ username }) : null;
    const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) {
      addHit(key, 15 * 60 * 1000);
      throw new HttpError(401, 'Wrong username or password');
    }

    clearHits(key);
    startSession(res, user);
    res.json(publicUser(user));
  })
);

router.post('/logout', (req, res) => {
  res.clearCookie(COOKIE, { ...cookieOptions(), maxAge: undefined });
  res.json({ ok: true });
});

// ---- Everything below needs a valid login. Sets req.owner (the company id) and req.user. ----
const requireAuth = ah(async (req, res, next) => {
  let payload;
  try {
    const token = req.cookies && req.cookies[COOKIE];
    if (!token) throw new Error('no token');
    payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload.id || !mongoose.isValidObjectId(payload.id)) throw new Error('bad token');
  } catch (e) {
    throw new HttpError(401, 'Please sign in again');
  }
  const user = await User.findById(payload.id).select('-passwordHash').lean();
  if (!user) throw new HttpError(401, 'Please sign in again');
  req.owner = user._id;
  req.user = publicUser(user);
  next();
});

router.get('/me', requireAuth, (req, res) => res.json(req.user));

// Edit company profile (username stays fixed because it is the login name)
router.put(
  '/profile',
  requireAuth,
  ah(async (req, res) => {
    const body = req.body || {};
    const update = {
      companyName: text(body.companyName, 'Company name', { max: 80 }),
      ownerName: text(body.ownerName, 'Your name', { max: 60 }),
      phone: text(body.phone, 'Phone number', { max: 30, required: false }),
      address: text(body.address, 'Address', { max: 200, required: false }),
    };
    // publicUser() only returns safe fields, so the password hash is never sent back
    const user = await User.findByIdAndUpdate(req.owner, update, { new: true });
    res.json(publicUser(user));
  })
);

router.put(
  '/password',
  requireAuth,
  ah(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    const next = checkPassword(newPassword, 'New password');

    const key = `pw:${String(req.owner)}`;
    if (isBlocked(key, 8)) throw new HttpError(429, 'Too many wrong attempts. Please wait a few minutes and try again.');

    const user = await User.findById(req.owner);
    if (!(await bcrypt.compare(String(currentPassword ?? ''), user.passwordHash))) {
      addHit(key, 15 * 60 * 1000);
      throw new HttpError(400, 'Your current password is not correct');
    }
    if (String(currentPassword) === next) throw new HttpError(400, 'The new password must be different from the current one');

    clearHits(key);
    user.passwordHash = await bcrypt.hash(next, 10);
    await user.save();
    res.json({ ok: true });
  })
);

module.exports = { router, requireAuth };
