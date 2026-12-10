# Tukang Hardware (shopping system demo)

A small online hardware shop built as a student portfolio project. It is a demo: nothing is for sale, nothing ships and no payment is taken.

## What it does

- Product catalogue with search, category filter and sorting
- Product pages with specifications and stock levels
- Cart with quantity changes and a delivery fee that drops to zero from RM150 or with self collection
- Checkout with form validation, a terms checkbox and cash on delivery only (no card or bank details are ever asked for)
- Optional accounts, with passwords stored as salted PBKDF2 hashes, never in plain text
- Admin view: add, edit and delete products, and move orders through statuses
- Terms, privacy, refunds and cookies pages, plus an about page with the business details a Malaysian online seller is expected to show
- "Delete all data stored by this site" button on the account page

## How it works

`site/` is plain HTML, CSS and JavaScript modules. There is no build step and no server code. All state (cart, accounts, orders, catalogue edits) lives in the visitor's `localStorage`, so the demo works on any static host and never collects data.

- `site/assets/store.js` owns the data: catalogue seed, cart, accounts, orders and the storage keys
- `site/assets/layout.js` renders the shared header and footer, the storage notice and form helpers
- `site/assets/site.css` is the single stylesheet

The site sets no cookies and loads nothing from third parties (no web fonts, icon CDNs, analytics or embeds).

## Run locally

Needs Node.js 20 or newer.

```
node serve.mjs 5173
```

Then open http://localhost:5173/. Opening the HTML files directly from disk will not work, because browsers block JavaScript modules on `file://` URLs.

## Deploy

`vercel.json` serves `site/` as a static site with a strict Content Security Policy. Any other static host works too: publish the `site/` folder.

## Accessibility

- Skip link, landmarks, one `h1` per page, visible focus outlines
- Every form field has a label; errors are written next to the field and linked with `aria-describedby`
- Keyboard-operable tabs on the account and admin pages
- Text and button colours meet WCAG AA contrast
- Product photos have descriptive alt text; decorative images use empty alt

## Photos

Product and banner photos are third-party photographs collected during the original coursework. None are AI generated. Sources and licences were not recorded, so verify each one before reusing it elsewhere. See `site/about.html#credits`.

## Original version

`OnlineShop_FInale/` holds the first version of the project: Node.js, Express and MySQL, with a Stripe test checkout. It needs a local MySQL database and a `STRIPE_SECRET_KEY` environment variable to run, and is kept for reference.
