// Vercel entry point. Static pages are served from site/ by Vercel; every /api/* request is
// rewritten here (see vercel.json) and handled by the same app as server.mjs.
// Storage is a SQLite file in /tmp, which belongs to one function instance: when Vercel starts a
// fresh instance, carts and orders start over. That suits this demo, whose data lasts 24 hours anyway.
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { openDb } from "../server/db.mjs";
import { createApp } from "../server/app.mjs";
import { createStripe } from "../server/stripe.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function makeApp() {
  let stripe = null;
  if (process.env.STRIPE_SECRET_KEY) {
    try {
      stripe = createStripe(process.env.STRIPE_SECRET_KEY);
    } catch (err) {
      console.warn(`Card payments are off: ${err.message}`);
    }
  }
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  return createApp({
    db: openDb("/tmp/tukang.db"),
    staticDir: resolve(root, "site"),
    trustProxy: true,
    staffEmail: process.env.STAFF_EMAIL || undefined,
    staffPassword: process.env.STAFF_PASSWORD || undefined,
    stripe,
    publicUrl: process.env.PUBLIC_URL || (host ? `https://${host}` : "http://localhost:3000"),
  });
}

let app = null;
let lastHousekeeping = 0;

export default async function handler(req, res) {
  app ??= makeApp();
  // No timers in serverless functions: tidy up at most every five minutes, on the back of a request.
  if (Date.now() - lastHousekeeping > 5 * 60 * 1000) {
    lastHousekeeping = Date.now();
    app.maintenance();
    app.sweepPayments().catch((err) => console.error(err));
  }
  return app.handle(req, res);
}
