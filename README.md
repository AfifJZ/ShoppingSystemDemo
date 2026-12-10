# Tukang Hardware

A small online hardware shop built as a student portfolio project. It is a working app with a real backend. Orders are recorded but not fulfilled, and no payment is taken.

## What it does

- Catalogue with search (by name, description or SKU), category filter and sorting
- Product pages with specifications and live stock
- Server-side cart; delivery is RM8, free from RM150 or with self collection
- Checkout with validation on both sides, a terms checkbox, and two payment options: cash on delivery, or card through Stripe Checkout in test mode
- Prices, stock and totals are recomputed on the server inside one transaction, so a tampered request cannot change them
- Optional accounts with scrypt-hashed passwords and HttpOnly session cookies
- Staff view behind its own sign-in: add, edit and delete products, restore the catalogue, move orders through statuses. Customers and guests get 403 from every staff endpoint.
- Terms, privacy, refunds and cookies pages, plus an about page with the business details a Malaysian online seller is expected to show
- "Delete my data now" button on the account page

## How it works

- `server.mjs` starts a Node.js HTTP server with no dependencies: `node:http`, `node:crypto` and the built-in `node:sqlite`.
- `server/app.mjs` holds the JSON API and the static file server. `server/db.mjs` holds the schema. `server/seed.mjs` holds the starting catalogue.
- Every browser gets its own **workspace**: a seeded copy of the catalogue plus its own cart, accounts and orders, linked by one HttpOnly, SameSite=Lax cookie. Visitors never see each other's data, so a reviewer signed in as staff only changes their own copy.
- Workspaces are deleted 24 hours after their last visit.
- Writes are protected against cross-site requests (Origin and Sec-Fetch-Site checks, JSON-only bodies) and rate limited per IP. Every page is served with a strict Content Security Policy.
- `site/` is the front end: plain HTML, CSS and JavaScript modules. `site/assets/api.js` is the API client, `layout.js` the shared header, footer and form helpers, `site.css` the only stylesheet. `site/assets/config.js` is shared by browser and server.

## Run locally

Needs Node.js 22.13 or newer (for `node:sqlite` and `--env-file-if-exists`). Settings can go in a `.env` file (copy `.env.example`).

```
npm start
```

Then open http://localhost:3000/. Settings:

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on (or pass it as the first argument: `node server.mjs 8080`) |
| `HOST` | `0.0.0.0` | Interface to bind |
| `DB_PATH` | `data/tukang.db` | SQLite file; the folder is created if missing |
| `TRUST_PROXY` | unset | Set to `1` behind a reverse proxy so client IPs and HTTPS are read from `X-Forwarded-*` headers |
| `STAFF_EMAIL` | `staff@tukang.test` | Staff sign-in email |
| `STAFF_PASSWORD` | `workshop-2026` | Staff sign-in password. Change it for any public deployment you do not want reviewers to use. |
| `STRIPE_SECRET_KEY` | unset | Stripe **test** secret key (`sk_test_...`). Turns on card payments. |
| `PUBLIC_URL` | request host | Base address for Stripe return links, e.g. `https://shop.example.com` |

No secret keys are needed for the shop itself. Card payments are optional (see below).

## Card payments (Stripe test mode)

1. Create a free Stripe account and open the test-mode API keys page: https://dashboard.stripe.com/test/apikeys
2. Copy `.env.example` to `.env` and set `STRIPE_SECRET_KEY` to the **test** secret key (`sk_test_...`). `.env` is ignored by git; never commit a key or paste it anywhere public.
3. Run `npm start`. The log says "Card payments: Stripe test mode is on" and the Card option appears at checkout.
4. Pay with Stripe's test card `4242 4242 4242 4242`, any future expiry date and any CVC.

How it works: the server holds the stock, creates a Checkout Session with prices from its own database, and sends the customer to Stripe's hosted page. When they come back, the server asks Stripe for the session's status and only then marks the order paid. If they cancel, or the session expires after 30 minutes, the order is cancelled, the stock is released and the items go back in the cart. Live keys (`sk_live_`) are refused, so no real money can move. Card details never touch this server.

Set `PUBLIC_URL` when deploying so Stripe's return links point at your domain.

## Roles

| Role | How | Can do |
| --- | --- | --- |
| Guest | No sign-in | Browse, cart, checkout, see orders placed while signed out |
| Customer | Create an account, or "Continue as sample customer" | The same, plus their own order history |
| Staff | `staff-login.html` with the staff email and password | Manage products and stock, restore the catalogue, see all orders in the workspace and change their status |

For portfolio reviewers, the default staff sign-in is `staff@tukang.test` / `workshop-2026`.

## Tests

```
npm test
```

Runs the API tests in `test/` against an in-memory database: workspace isolation, cart and stock rules, checkout validation, admin permissions, password hashing, cross-site protection, data deletion, idle-workspace cleanup and static file safety.

## Deploy

**Vercel (as set up in this repo).** `vercel.json` serves `site/` as static files and rewrites `/api/*` to one function, `api/index.mjs`, which runs the same app. The database is a SQLite file in the function's `/tmp`, which belongs to one function instance: when Vercel starts a fresh instance, carts and orders start over. That is acceptable for this demo, whose data only lasts 24 hours anyway. Optional environment variables in the Vercel project: `STRIPE_SECRET_KEY` (test key), `PUBLIC_URL`, `STAFF_EMAIL`, `STAFF_PASSWORD`.

**A normal Node host** (Render, Railway, Fly.io) keeps data properly: run `npm start`, set `TRUST_PROXY=1`, and point `DB_PATH` at a persistent volume.

## Design

Laid out like a trade hardware retailer: header search, a category row, product cards with stock status and an Add button, one orange action colour, and tape-measure rulers as the one decorative detail. Text uses Plus Jakarta Sans (SIL Open Font License), served from `site/assets/fonts`. Icons come from Lucide (ISC licence). Nothing is loaded from third-party servers.

## Accessibility

- Skip link, landmarks, one `h1` per page, visible focus outlines
- Every form field has a label; client and server errors are written next to the field and linked with `aria-describedby`
- Keyboard-operable tabs on the account and admin pages
- Text and button colours meet WCAG AA contrast
- Product photos have descriptive alt text; decorative images use empty alt
- Tables become stacked rows on small screens instead of scrolling sideways

## Photos

Product and banner photos are third-party photographs collected during the original coursework. None are AI generated. Sources and licences were not recorded, so verify each one before reusing it elsewhere. See `site/about.html#credits`.

## Original version

`OnlineShop_FInale/` holds the first version of the project: Node.js, Express and MySQL, with a Stripe test checkout. It needs a local MySQL database and a `STRIPE_SECRET_KEY` environment variable to run, and is kept for reference.
