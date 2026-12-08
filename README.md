# Ashiva

Plastic waste purchase, granule sales and customer khata (ledger) system.

**Stack:** React + Vite (frontend) · Express.js + MongoDB/Mongoose (backend)

## Build status

- [x] Part 1: Backend API
- [x] Part 2: Frontend: layout, login, dashboard, help for new users
- [x] Part 3: Frontend: Buy Waste, Sell Granules, Customers + khata, payments, Wastage (this zip)

## Backend setup

```bash
cd server
npm install
cp .env.example .env     # set MONGO_URI, JWT_SECRET, ADMIN_USERNAME, ADMIN_PASSWORD
npm run dev
```

## Frontend setup

```bash
cd client
npm install
npm run dev              # http://localhost:5173 (proxies /api to the server on :5000)
```

Production: copy `.env.example` to `.env`, set `VITE_API_URL` to your deployed API
(for example `https://your-api.onrender.com/api`), and on the server set `CLIENT_ORIGIN`
to the site URL and `COOKIE_SECURE=true`. `public/_redirects` handles SPA routing on Render.

Built for phones first: bottom tab bar on mobile, sidebar on tablet and laptop, 48px tap targets,
light/dark mode, a "Get started" checklist and a "How does this work?" help sheet for new users.

## Using the app (first-time walkthrough)

1. **Buy Waste**: add each purchase from a supplier (stock goes up).
2. **Customers**: add each party once.
3. **Sell Granules**: choose the customer, kg and rate (stock goes down, their balance goes up).
4. **Customers > open a customer > Receive payment** (balance goes down). The khata shows every sale and payment with a running balance, and a WhatsApp reminder button when money is pending.
5. **Wastage**: log washing and melting loss so stock matches the godown.

Every entry can be edited or deleted; stock and balances correct themselves.

## How stock and balances work

| Action | Stock effect | Customer balance |
| --- | --- | --- |
| Add purchase | `+ weight` | n/a |
| Edit purchase | `+ (new - old)`; blocked if stock would go negative | n/a |
| Delete purchase | `- weight`; blocked if stock would go negative | n/a |
| Create sale | needs `stock >= weight`, then `- weight` | `+ total` |
| Edit sale | `+ old - new`; blocked if short | recalculated |
| Delete sale | `+ weight` | `- total` |
| Record / edit / delete payment | none | recalculated |
| Log processing loss | `- weight` (blocked if more than stock) | n/a |

- Live stock is one document (`Settings`, `_id: "main"`), changed with atomic `$inc`
  and a `$gte` guard in the query, so concurrent requests can never push it negative.
- Customer balance is **derived** (sum of sales minus sum of payments) on every read,
  so it can never drift from the ledger after edits or deletes.
- Sale `totalAmount` is always computed on the server (`weightKg * ratePerKg`).
- No MongoDB transactions are used, so it works on a standalone local `mongod` as well as Atlas.

## API (all under `/api`, cookie auth after login)

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/login` `/auth/logout` · GET `/auth/me` | Auth (JWT in httpOnly cookie) |
| GET | `/dashboard?month=YYYY-MM` | Stock + low flag, market outstanding, month kg bought/sold/lost |
| PUT | `/settings` | `{ lowStockThreshold }` |
| GET | `/purchases?q=&from=&to=` | Searchable, date-filterable ledger + totals |
| POST / PUT / DELETE | `/purchases[/:id]` | `{ supplierName, date, weightKg, rate }` |
| GET / POST | `/customers` | List with sales / paid / balance; create |
| GET | `/customers/:id` | Header summary + unified timeline (+ `sales`, `payments` split) |
| PUT / DELETE | `/customers/:id` | Delete blocked if the customer has history |
| GET / POST / PUT / DELETE | `/sales[/:id]` | `{ customer, granuleType, weightKg, ratePerKg, date }` |
| GET / POST / PUT / DELETE | `/payments[/:id]` | `{ customer, amount, mode: Cash/Bank/UPI, date }` |
| GET / POST / DELETE | `/losses[/:id]` | Washing / extrusion loss entries |
