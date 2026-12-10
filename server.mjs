// Starts the Tukang Hardware demo: node server.mjs
// Environment: PORT (default 3000), HOST (default 0.0.0.0), DB_PATH (default data/tukang.db),
// TRUST_PROXY=1 when running behind a reverse proxy that sets X-Forwarded-For/Proto,
// STAFF_EMAIL and STAFF_PASSWORD for the staff sign-in (defaults are in README.md),
// STRIPE_SECRET_KEY (sk_test_ only) to turn on card payments, PUBLIC_URL for Stripe return links.
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { openDb } from "./server/db.mjs";
import { createApp } from "./server/app.mjs";
import { createStripe } from "./server/stripe.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.argv[2] ?? process.env.PORT ?? 3000);
const host = process.env.HOST ?? "0.0.0.0";
const dbPath = resolve(root, process.env.DB_PATH ?? "data/tukang.db");

const db = openDb(dbPath);

// Card payments run only with a Stripe test-mode key; live keys are refused so no real money moves.
let stripe = null;
const stripeKey = process.env.STRIPE_SECRET_KEY;
if (stripeKey) {
  try {
    stripe = createStripe(stripeKey);
    console.log("Card payments: Stripe test mode is on.");
  } catch (err) {
    console.warn(`Card payments are off: ${err.message}`);
  }
}
const app = createApp({
  db,
  staticDir: resolve(root, "site"),
  trustProxy: process.env.TRUST_PROXY === "1",
  staffEmail: process.env.STAFF_EMAIL || undefined,
  staffPassword: process.env.STAFF_PASSWORD || undefined,
  stripe,
  publicUrl: process.env.PUBLIC_URL || `http://localhost:${port}`,
});

if (!process.env.STAFF_PASSWORD) {
  console.warn("STAFF_PASSWORD is not set: using the reviewer default from README.md. Staff only ever see their own browser's workspace.");
}
app.maintenance();
setInterval(() => {
  const removed = app.maintenance();
  if (removed) console.log(`Removed ${removed} idle workspace(s).`);
}, 15 * 60 * 1000).unref();
// Settles card orders whose customers never came back from Stripe.
setInterval(() => app.sweepPayments().catch((err) => console.error(err)), 5 * 60 * 1000).unref();

const server = createServer(app.handle);
server.listen(port, host, () => console.log(`Tukang Hardware demo on http://localhost:${port}/`));

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}
