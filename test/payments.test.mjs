import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { openDb } from "../server/db.mjs";
import { createApp } from "../server/app.mjs";
import { createStripe, StripeError } from "../server/stripe.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Stands in for Stripe: records calls and lets each test decide what Stripe says. */
function fakeStripe() {
  const sessions = new Map();
  let n = 0;
  return {
    sessions,
    failNext: false,
    async createCheckoutSession(params) {
      if (this.failNext) { this.failNext = false; throw new StripeError("Stripe is down"); }
      const id = `cs_test_${++n}`;
      sessions.set(id, { id, params, status: "open", payment_status: "unpaid", url: `https://checkout.stripe.com/c/pay/${id}` });
      return sessions.get(id);
    },
    async retrieveCheckoutSession(id) { return sessions.get(id); },
    async expireCheckoutSession(id) { const s = sessions.get(id); if (s.status === "open") s.status = "expired"; return s; },
    pay(id) { const s = sessions.get(id); s.status = "complete"; s.payment_status = "paid"; },
  };
}

const stripe = fakeStripe();
const db = openDb(":memory:");
const app = createApp({ db, staticDir: resolve(root, "site"), stripe, publicUrl: "https://shop.example" });
const plainApp = createApp({ db: openDb(":memory:"), staticDir: resolve(root, "site") });
let server, plain, base, plainBase;

before(async () => {
  server = createServer(app.handle);
  plain = createServer(plainApp.handle);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  await new Promise((r) => plain.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
  plainBase = `http://127.0.0.1:${plain.address().port}`;
});
after(() => { server.close(); plain.close(); });

function client(origin = () => base) {
  let cookie = "";
  return async (method, path, body) => {
    const res = await fetch(origin() + path, {
      method,
      headers: { ...(cookie && { cookie }), ...(body !== undefined && { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    return { status: res.status, json: await res.json() };
  };
}

const details = { name: "Card Buyer", phone: "012-345 6789", address: "1 Jalan Ujian", delivery: "door", payment: "card", agree: true };
const stock = async (c, id) => (await c("GET", `/api/products/${id}`)).json.product.stock;

test("only test-mode keys are accepted", () => {
  assert.throws(() => createStripe("sk_live_abc123"), StripeError);
  assert.throws(() => createStripe(""), StripeError);
  assert.equal(createStripe("sk_test_abc123", async () => ({})).testMode, true);
});

test("card payment is refused when Stripe is not configured", async () => {
  const c = client(() => plainBase);
  assert.equal((await c("GET", "/api/session")).json.cardPayments, false);
  await c("POST", "/api/cart/items", { productId: "desk-stapler", qty: 1 });
  const r = await c("POST", "/api/orders", details);
  assert.equal(r.status, 400);
  assert.equal(r.json.field, "payment");
});

test("card checkout holds stock, sends server prices to Stripe and returns its page", async () => {
  const c = client();
  assert.equal((await c("GET", "/api/session")).json.cardPayments, true);
  await c("POST", "/api/cart/items", { productId: "pipe-wrench-14in", qty: 2 });
  const r = await c("POST", "/api/orders", { ...details, total: 1 });
  assert.equal(r.status, 201);
  assert.match(r.json.checkoutUrl, /^https:\/\/checkout\.stripe\.com\//);
  assert.equal(r.json.order.status, "Awaiting payment");
  assert.equal(r.json.order.paymentStatus, "pending");
  const sent = [...stripe.sessions.values()].at(-1).params;
  assert.equal(sent.line_items[0].price_data.unit_amount, 4500);
  assert.equal(sent.line_items[0].quantity, 2);
  assert.equal(sent.line_items[0].price_data.currency, "myr");
  assert.deepEqual(sent.line_items[1], { quantity: 1, price_data: { currency: "myr", unit_amount: 800, product_data: { name: "Delivery" } } }, "RM90 order pays the RM8 delivery fee");
  assert.equal(sent.success_url, `https://shop.example/order.html?id=${r.json.order.id}`);
  assert.equal(await stock(c, "pipe-wrench-14in"), 4);
  assert.equal((await c("GET", "/api/cart")).json.count, 0);
});

test("an order is marked paid only after Stripe says so", async () => {
  const c = client();
  await c("POST", "/api/cart/items", { productId: "desk-stapler", qty: 1 });
  const { order } = (await c("POST", "/api/orders", details)).json;
  assert.equal((await c("GET", `/api/orders/${order.id}`)).json.order.paymentStatus, "pending");
  const sessionId = [...stripe.sessions.values()].at(-1).id;
  stripe.pay(sessionId);
  const after = (await c("GET", `/api/orders/${order.id}`)).json.order;
  assert.equal(after.paymentStatus, "paid");
  assert.equal(after.status, "Received");
  const cancel = await c("POST", `/api/orders/${order.id}/cancel-payment`, {});
  assert.equal(cancel.json.order.paymentStatus, "paid", "a paid order is never cancelled");
});

test("cancelling returns stock and puts the items back in the cart", async () => {
  const c = client();
  await c("POST", "/api/cart/items", { productId: "tape-measure-5m", qty: 3 });
  const { order } = (await c("POST", "/api/orders", details)).json;
  assert.equal(await stock(c, "tape-measure-5m"), 37);
  const r = await c("POST", `/api/orders/${order.id}/cancel-payment`, {});
  assert.equal(r.json.order.paymentStatus, "cancelled");
  assert.equal(r.json.order.status, "Cancelled");
  assert.equal(r.json.cart.count, 3);
  assert.equal(await stock(c, "tape-measure-5m"), 40);
  assert.equal([...stripe.sessions.values()].at(-1).status, "expired");
});

test("a Stripe outage cancels the attempt and keeps the cart", async () => {
  const c = client();
  await c("POST", "/api/cart/items", { productId: "utility-knife-18mm", qty: 2 });
  stripe.failNext = true;
  const r = await c("POST", "/api/orders", details);
  assert.equal(r.status, 502);
  assert.equal(await stock(c, "utility-knife-18mm"), 55);
  assert.equal((await c("GET", "/api/cart")).json.count, 2);
});

test("another browser cannot cancel someone else's payment", async () => {
  const owner = client();
  const other = client();
  await owner("POST", "/api/cart/items", { productId: "desk-stapler", qty: 1 });
  const { order } = (await owner("POST", "/api/orders", details)).json;
  assert.equal((await other("POST", `/api/orders/${order.id}/cancel-payment`, {})).status, 404);
});
