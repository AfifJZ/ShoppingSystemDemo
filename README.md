# Tukang Hardware (shopping system demo)

A small online hardware shop built as a student portfolio project. It is a working app with a real backend, but it is still a demo: nothing is for sale, nothing ships and no payment is taken.

## What it does

- Catalogue with search (by name, description or SKU), category filter and sorting
- Product pages with specifications and live stock
- Server-side cart; delivery is RM8, free from RM150 or with self collection
- Checkout with validation on both sides, a terms checkbox and cash on delivery only (no card or bank details are ever asked for)
- Prices, stock and totals are recomputed on the server inside one transaction, so a tampered request cannot change them
- Optional accounts with scrypt-hashed passwords and HttpOnly session cookies
- Admin view: add, edit and delete products, restore the catalogue, move orders through statuses
- Terms, privacy, refunds and cookies pages, plus an about page with the business details a Malaysian online seller is expected to show
- "Delete my demo workspace now" button on the account page

## How it works

- `server.mjs` starts a Node.js HTTP server with no dependencies: `node:http`, `node:crypto` and the built-in `node:sqlite`.
- `server/app.mjs` holds the JSON API and the static file server. `server/db.mjs` holds the schema. `server/seed.mjs` holds the starting catalogue.
- Every browser gets its own **demo workspace**: a seeded copy of the catalogue plus its own cart, accounts and orders, linked by one HttpOnly, SameSite=Lax cookie. Visitors never see each other's data, and anyone can try the admin role without affecting anyone else.
- Workspaces are deleted 24 hours after their last visit.
- Writes are protected against cross-site requests (Origin and Sec-Fetch-Site checks, JSON-only bodies) and rate limited per IP. Every page is served with a strict Content Security Policy.
- `site/` is the front end: plain HTML, CSS and JavaScript modules. `site/assets/api.js` is the API client, `layout.js` the shared header, footer and form helpers, `site.css` the only stylesheet. `site/assets/config.js` is shared by browser and server.

## Run locally

Needs Node.js 22.13 or newer (for `node:sqlite`).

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

No secret keys are needed.

## Tests

```
npm test
```

Runs the API tests in `test/` against an in-memory database: workspace isolation, cart and stock rules, checkout validation, admin permissions, password hashing, cross-site protection, data deletion, idle-workspace cleanup and static file safety.

## Deploy

Any host that runs a long-lived Node.js 22.13+ process with a writable disk works, for example Render, Railway or Fly.io. Set `TRUST_PROXY=1` there, and point `DB_PATH` at the persistent volume. Serverless platforms that do not keep files between requests are not a good fit for the SQLite database.

## Design

Workshop spec sheet: ink and paper colours, a blueprint grid behind the hero, tape-measure rulers between sections, monospace SKU and spec labels, orange for actions and safety yellow for highlights. Headings use Barlow Condensed (SIL Open Font License), served from `site/assets/fonts`. Icons come from Lucide (ISC licence). Nothing is loaded from third-party servers.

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
