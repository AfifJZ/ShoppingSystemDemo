import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { openDb } from "../server/db.mjs";
import { createApp } from "../server/app.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let server, base, clock = Date.now();
const db = openDb(":memory:");
const app = createApp({ db, staticDir: resolve(root, "site"), now: () => clock });

before(async () => {
  server = createServer(app.handle);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

/** A browser-like client that keeps its own cookie. */
function client() {
  let cookie = "";
  return async function call(method, path, body, headers = {}) {
    const res = await fetch(base + path, {
      method,
      headers: { ...(cookie && { cookie }), ...(body !== undefined && { "content-type": "application/json" }), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const type = res.headers.get("content-type") ?? "";
    return { status: res.status, headers: res.headers, json: type.includes("json") ? await res.json() : await res.text() };
  };
}

const checkout = { name: "Test Customer", phone: "012-345 6789", address: "1 Jalan Ujian", delivery: "door", payment: "cod", agree: true };

test("new visitor gets a seeded workspace and an HttpOnly cookie", async () => {
  const c = client();
  const r = await c("GET", "/api/products");
  assert.equal(r.status, 200);
  assert.equal(r.json.products.length, 10);
  assert.match(r.headers.get("set-cookie"), /th_sid=.+HttpOnly; SameSite=Lax/);
});

test("workspaces are isolated between browsers", async () => {
  const a = client();
  const b = client();
  await a("POST", "/api/auth/staff", { email: "staff@tukang.test", password: "workshop-2026" });
  const del = await a("DELETE", "/api/products/claw-hammer-16oz");
  assert.equal(del.status, 200);
  assert.equal((await a("GET", "/api/products")).json.products.length, 9);
  assert.equal((await b("GET", "/api/products")).json.products.length, 10);
});

test("filters, search and sort", async () => {
  const c = client();
  const cat = await c("GET", "/api/products?category=office");
  assert.deepEqual(cat.json.products.map((p) => p.id), ["desk-stapler", "two-hole-punch"]);
  const qr = await c("GET", "/api/products?q=wrench");
  assert.equal(qr.json.products.length, 2);
  const sorted = await c("GET", "/api/products?sort=price-asc");
  assert.equal(sorted.json.products[0].id, "utility-knife-18mm");
});

test("cart caps quantity at stock and totals delivery", async () => {
  const c = client();
  let r = await c("POST", "/api/cart/items", { productId: "wood-screws-assorted", qty: 5 });
  assert.equal(r.status, 200);
  assert.equal(r.json.added, 3);
  r = await c("POST", "/api/cart/items", { productId: "wood-screws-assorted", qty: 1 });
  assert.equal(r.status, 409);
  r = await c("GET", "/api/cart");
  assert.equal(r.json.subtotal, 38.7);
  assert.equal(r.json.deliveryFee, 8);
  assert.equal(r.json.total, 46.7);
  r = await c("GET", "/api/cart?delivery=collect");
  assert.equal(r.json.deliveryFee, 0);
});

test("checkout validates input, recomputes totals, takes stock and clears the cart", async () => {
  const c = client();
  await c("POST", "/api/cart/items", { productId: "pipe-wrench-14in", qty: 4 });
  let r = await c("POST", "/api/orders", { ...checkout, phone: "abc" });
  assert.equal(r.status, 400);
  assert.equal(r.json.field, "phone");
  r = await c("POST", "/api/orders", { ...checkout, agree: false });
  assert.equal(r.json.field, "agree");
  r = await c("POST", "/api/orders", { ...checkout, payment: "card" });
  assert.equal(r.json.field, "payment");
  r = await c("POST", "/api/orders", { ...checkout, total: 1 });
  assert.equal(r.status, 201);
  assert.equal(r.json.order.total, 180);
  assert.equal(r.json.order.deliveryFee, 0);
  assert.equal((await c("GET", "/api/products/pipe-wrench-14in")).json.product.stock, 2);
  assert.equal((await c("GET", "/api/cart")).json.count, 0);
  const list = await c("GET", "/api/orders");
  assert.equal(list.json.orders.length, 1);
});

test("order fails when stock dropped below the cart quantity", async () => {
  const c = client();
  await c("POST", "/api/cart/items", { productId: "desk-stapler", qty: 5 });
  await c("POST", "/api/auth/staff", { email: "staff@tukang.test", password: "workshop-2026" });
  const p = (await c("GET", "/api/products/desk-stapler")).json.product;
  await c("PUT", "/api/products/desk-stapler", { ...p, stock: 2 });
  await c("POST", "/api/auth/logout", {});
  const r = await c("POST", "/api/orders", checkout);
  assert.equal(r.status, 409);
  assert.match(r.json.error, /Only 2 of Desk stapler/);
});

test("admin endpoints need the admin role", async () => {
  const c = client();
  assert.equal((await c("DELETE", "/api/products/desk-stapler")).status, 403);
  await c("POST", "/api/auth/sample-customer", {});
  assert.equal((await c("POST", "/api/admin/reset-catalogue", {})).status, 403);
});

test("admin can add, edit, reset and update order status", async () => {
  const c = client();
  await c("POST", "/api/auth/staff", { email: "staff@tukang.test", password: "workshop-2026" });
  const bad = await c("POST", "/api/products", { name: "X", category: "hand", price: 5, stock: 1, description: "d", image: "../secret", imageAlt: "a" });
  assert.equal(bad.json.field, "image");
  const add = await c("POST", "/api/products", { name: "<b>Spirit level</b>", category: "measure", price: "24.5", stock: "7", description: "60 cm", image: "img/hammer.jpg", imageAlt: "Level" });
  assert.equal(add.status, 201);
  assert.equal(add.json.product.sku, "TH-111");
  assert.equal(add.json.product.name, "<b>Spirit level</b>");
  const edit = await c("PUT", `/api/products/${add.json.product.id}`, { ...add.json.product, price: 19.9 });
  assert.equal(edit.json.product.price, 19.9);
  await c("POST", "/api/auth/logout", {});
  await c("POST", "/api/cart/items", { productId: "tape-measure-5m", qty: 1 });
  const order = (await c("POST", "/api/orders", { ...checkout, delivery: "collect", address: "" })).json.order;
  await c("POST", "/api/auth/staff", { email: "staff@tukang.test", password: "workshop-2026" });
  const st = await c("PATCH", `/api/orders/${order.id}`, { status: "Packed" });
  assert.equal(st.json.order.status, "Packed");
  assert.equal((await c("PATCH", `/api/orders/${order.id}`, { status: "Lost" })).status, 400);
  assert.equal((await c("GET", "/api/orders")).json.orders.length, 1);
  const reset = await c("POST", "/api/admin/reset-catalogue", {});
  assert.equal(reset.json.products.length, 10);
});

test("register, sign out, sign in; passwords are hashed", async () => {
  const c = client();
  let r = await c("POST", "/api/auth/register", { name: "Ali", email: "ALI@example.test", password: "short", agree: true });
  assert.equal(r.json.field, "password");
  r = await c("POST", "/api/auth/register", { name: "Ali", email: "ALI@example.test", password: "long-enough-1", agree: true });
  assert.equal(r.status, 201);
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get("ali@example.test");
  assert.notEqual(row.hash, "long-enough-1");
  assert.equal(row.hash.length, 64);
  await c("POST", "/api/auth/logout", {});
  assert.equal((await c("GET", "/api/session")).json.signedIn, false);
  assert.equal((await c("POST", "/api/auth/login", { email: "ali@example.test", password: "wrong-pass" })).status, 401);
  r = await c("POST", "/api/auth/login", { email: "ali@example.test", password: "long-enough-1" });
  assert.equal(r.status, 200);
  assert.equal((await c("GET", "/api/session")).json.name, "Ali");
});

test("cross-site writes and non-JSON bodies are refused", async () => {
  const c = client();
  await c("GET", "/api/session");
  const cross = await c("POST", "/api/cart/items", { productId: "desk-stapler", qty: 1 }, { origin: "https://evil.example" });
  assert.equal(cross.status, 403);
  const form = await c("POST", "/api/cart/items", undefined, { "content-type": "application/x-www-form-urlencoded" });
  assert.equal(form.status, 415);
});

test("deleting data removes the workspace and clears the cookie", async () => {
  const c = client();
  await c("POST", "/api/cart/items", { productId: "desk-stapler", qty: 1 });
  const before = db.prepare("SELECT COUNT(*) AS n FROM workspaces").get().n;
  const r = await c("DELETE", "/api/me");
  assert.equal(r.status, 200);
  assert.match(r.headers.get("set-cookie"), /Max-Age=0/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM workspaces").get().n, before - 1);
});

test("idle workspaces are purged after 24 hours", async () => {
  const c = client();
  await c("GET", "/api/session");
  const count = () => db.prepare("SELECT COUNT(*) AS n FROM workspaces").get().n;
  const n = count();
  clock += 25 * 3600 * 1000;
  assert.ok(app.maintenance() >= 1);
  assert.ok(count() < n);
  const again = await c("GET", "/api/cart");
  assert.equal(again.status, 200);
  assert.equal(again.json.count, 0);
});

test("static files are served with security headers and no path traversal", async () => {
  const c = client();
  const home = await c("GET", "/");
  assert.equal(home.status, 200);
  assert.match(home.headers.get("content-security-policy"), /default-src 'self'/);
  const trav = await fetch(base + "/..%2fserver%2fapp.mjs");
  assert.ok([403, 404].includes(trav.status));
  const missing = await c("GET", "/nope.html");
  assert.equal(missing.status, 404);
});

test("an order can only be opened by the account that placed it, or staff", async () => {
  const c = client();
  await c("POST", "/api/auth/register", { name: "Owner", email: "owner@example.test", password: "owner-pass-1", agree: true });
  await c("POST", "/api/cart/items", { productId: "desk-stapler", qty: 1 });
  const order = (await c("POST", "/api/orders", checkout)).json.order;
  assert.equal((await c("GET", `/api/orders/${order.id}`)).status, 200);
  await c("POST", "/api/auth/logout", {});
  assert.equal((await c("GET", `/api/orders/${order.id}`)).status, 404);
  await c("POST", "/api/auth/sample-customer", {});
  assert.equal((await c("GET", `/api/orders/${order.id}`)).status, 404);
  await c("POST", "/api/auth/staff", { email: "staff@tukang.test", password: "workshop-2026" });
  assert.equal((await c("GET", `/api/orders/${order.id}`)).status, 200);
});

test("staff access needs the staff sign-in; customers cannot become staff", async () => {
  const c = client();
  assert.equal((await c("POST", "/api/auth/staff", { email: "staff@tukang.test", password: "wrong-password" })).status, 401);
  assert.equal((await c("POST", "/api/auth/staff", { email: "someone@tukang.test", password: "workshop-2026" })).status, 401);
  assert.equal((await c("POST", "/api/auth/quick", { role: "admin" })).status, 404);
  await c("POST", "/api/auth/register", { name: "Cust", email: "cust@example.test", password: "cust-pass-123", agree: true });
  assert.equal((await c("GET", "/api/session")).json.role, "customer");
  assert.equal((await c("POST", "/api/products", { name: "X" })).status, 403);
  assert.equal((await c("GET", "/api/orders")).json.orders.length, 0);
  assert.equal((await c("POST", "/api/auth/staff", { email: "STAFF@tukang.test", password: "workshop-2026" })).status, 200);
  assert.equal((await c("GET", "/api/session")).json.role, "admin");
});

test("staff cannot shop, and see all orders; customers only see their own", async () => {
  const c = client();
  await c("POST", "/api/cart/items", { productId: "desk-stapler", qty: 1 });
  await c("POST", "/api/orders", checkout);
  await c("POST", "/api/auth/staff", { email: "staff@tukang.test", password: "workshop-2026" });
  assert.equal((await c("POST", "/api/cart/items", { productId: "desk-stapler", qty: 1 })).status, 403);
  assert.equal((await c("PUT", "/api/cart/items/desk-stapler", { qty: 2 })).status, 403);
  assert.equal((await c("DELETE", "/api/cart/items/desk-stapler")).status, 403);
  assert.equal((await c("POST", "/api/orders", checkout)).status, 403);
  assert.equal((await c("GET", "/api/orders")).json.orders.length, 1);
  await c("POST", "/api/auth/sample-customer", {});
  assert.equal((await c("GET", "/api/orders")).json.orders.length, 0);
});
