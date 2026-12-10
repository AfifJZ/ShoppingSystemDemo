// HTTP API and static file server for Tukang Hardware.
// No dependencies: node:http, node:crypto and node:sqlite only.
import { readFile } from "node:fs/promises";
import { randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { extname, join, normalize, resolve, sep } from "node:path";
import { transaction, seedProducts, purgeIdleWorkspaces } from "./db.mjs";
import { BUSINESS, CATEGORIES, PHOTOS, ORDER_STATUSES, LIMITS } from "../site/assets/config.js";

const scrypt = promisify(scryptCb);
const COOKIE = "th_sid";
const HOUR = 3600 * 1000;
const WORKSPACE_TTL = BUSINESS.workspaceHours * HOUR;
const MAX_BODY = 32 * 1024;

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json",
};

const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' data:; font-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

export class HttpError extends Error {
  constructor(status, message, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

// ---------- small helpers ----------

function rateLimiter(max, windowMs, now) {
  const hits = new Map();
  return {
    allow(key) {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((x) => t - x < windowMs);
      const ok = recent.length < max;
      if (ok) recent.push(t);
      hits.set(key, recent);
      return ok;
    },
    sweep() {
      const t = now();
      for (const [k, v] of hits) if (v.every((x) => t - x >= windowMs)) hits.delete(k);
    },
  };
}

function parseCookies(header = "") {
  const out = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function text(value, field, label, { min = 1, max = 200, required = true, pattern, message } = {}) {
  if (value === undefined || value === null) value = "";
  if (typeof value !== "string") throw new HttpError(400, `${label} must be text.`, field);
  const v = value.trim();
  if (!v && !required) return "";
  if (v.length < min || v.length > max) {
    throw new HttpError(400, message ?? (v ? `${label} must be ${min} to ${max} characters.` : `Enter ${label.toLowerCase()}.`), field);
  }
  if (pattern && !pattern.test(v)) throw new HttpError(400, message ?? `${label} is not valid.`, field);
  return v;
}

function int(value, field, label, min, max) {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${label} must be a whole number from ${min} to ${max}.`, field);
  return n;
}

function priceToSen(value, field) {
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0.1 || n > 99999 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) {
    throw new HttpError(400, "Price must be between RM0.10 and RM99,999, with at most two decimals.", field);
  }
  return Math.round(n * 100);
}

const sen = (n) => Math.round(Number(n)) / 100;
const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

function productJson(r) {
  return {
    id: r.id,
    sku: r.sku,
    name: r.name,
    category: r.category,
    price: sen(r.price_sen),
    stock: Number(r.stock),
    image: r.image,
    imageAlt: r.image_alt,
    description: r.description,
    specs: JSON.parse(r.specs || "{}"),
  };
}

// ---------- app ----------

export function createApp({
  db,
  staticDir,
  now = () => Date.now(),
  trustProxy = false,
  secureCookies = "auto",
  staffEmail = "staff@tukang.test",
  staffPassword = "workshop-2026",
  stripe = null,
  publicUrl = null,
}) {
  staffEmail = staffEmail.trim().toLowerCase();
  if (stripe && !publicUrl) throw new Error("publicUrl is required when card payments are on, so Stripe's return links never come from the Host header.");
  staticDir = resolve(staticDir);
  const loginLimiter = rateLimiter(10, 10 * 60 * 1000, now);
  const workspaceLimiter = rateLimiter(60, HOUR, now);
  const writeLimiter = rateLimiter(300, 60 * 1000, now);

  const q = {
    session: db.prepare(
      `SELECT s.id, s.workspace_id, s.user_id, s.role, s.name, s.email, w.last_seen
       FROM sessions s JOIN workspaces w ON w.id = s.workspace_id WHERE s.id = ?`,
    ),
    touch: db.prepare("UPDATE workspaces SET last_seen = ? WHERE id = ?"),
    newWorkspace: db.prepare("INSERT INTO workspaces (id, created_at, last_seen) VALUES (?, ?, ?)"),
    newSession: db.prepare("INSERT INTO sessions (id, workspace_id, created_at) VALUES (?, ?, ?)"),
    setIdentity: db.prepare("UPDATE sessions SET user_id = ?, role = ?, name = ?, email = ? WHERE id = ?"),
    products: db.prepare("SELECT * FROM products WHERE workspace_id = ? ORDER BY position"),
    product: db.prepare("SELECT * FROM products WHERE workspace_id = ? AND id = ?"),
    productCount: db.prepare("SELECT COUNT(*) AS n, COALESCE(MAX(position), 0) AS maxPos FROM products WHERE workspace_id = ?"),
    skus: db.prepare("SELECT sku FROM products WHERE workspace_id = ?"),
    insertProduct: db.prepare(
      `INSERT INTO products (workspace_id, id, sku, name, category, price_sen, stock, image, image_alt, description, specs, position)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ),
    updateProduct: db.prepare(
      `UPDATE products SET name = ?, category = ?, price_sen = ?, stock = ?, image = ?, image_alt = ?, description = ?
       WHERE workspace_id = ? AND id = ?`,
    ),
    deleteProduct: db.prepare("DELETE FROM products WHERE workspace_id = ? AND id = ?"),
    deleteProducts: db.prepare("DELETE FROM products WHERE workspace_id = ?"),
    cart: db.prepare(
      `SELECT c.product_id, c.qty, p.* FROM cart_items c
       JOIN products p ON p.workspace_id = c.workspace_id AND p.id = c.product_id
       WHERE c.workspace_id = ? ORDER BY p.position`,
    ),
    cartQty: db.prepare("SELECT qty FROM cart_items WHERE workspace_id = ? AND product_id = ?"),
    upsertCart: db.prepare(
      `INSERT INTO cart_items (workspace_id, product_id, qty) VALUES (?, ?, ?)
       ON CONFLICT (workspace_id, product_id) DO UPDATE SET qty = excluded.qty`,
    ),
    deleteCartLine: db.prepare("DELETE FROM cart_items WHERE workspace_id = ? AND product_id = ?"),
    clearCart: db.prepare("DELETE FROM cart_items WHERE workspace_id = ?"),
    orphanCart: db.prepare(
      "DELETE FROM cart_items WHERE workspace_id = ? AND product_id NOT IN (SELECT id FROM products WHERE workspace_id = ?)",
    ),
    orderCount: db.prepare("SELECT COUNT(*) AS n FROM orders WHERE workspace_id = ?"),
    insertOrder: db.prepare(
      `INSERT INTO orders (id, workspace_id, user_id, created_at, status, delivery, payment, name, phone, address, note, subtotal_sen, delivery_sen, total_sen)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ),
    insertLine: db.prepare("INSERT INTO order_lines (order_id, product_id, name, price_sen, qty) VALUES (?, ?, ?, ?, ?)"),
    takeStock: db.prepare("UPDATE products SET stock = stock - ? WHERE workspace_id = ? AND id = ? AND stock >= ?"),
    ordersAll: db.prepare("SELECT * FROM orders WHERE workspace_id = ? ORDER BY created_at DESC"),
    ordersFor: db.prepare("SELECT * FROM orders WHERE workspace_id = ? AND user_id IS ? ORDER BY created_at DESC"),
    order: db.prepare("SELECT * FROM orders WHERE workspace_id = ? AND id = ?"),
    lines: db.prepare("SELECT * FROM order_lines WHERE order_id = ?"),
    setStatus: db.prepare("UPDATE orders SET status = ? WHERE workspace_id = ? AND id = ?"),
    setPayment: db.prepare("UPDATE orders SET payment_status = ? WHERE id = ?"),
    setSession: db.prepare("UPDATE orders SET stripe_session_id = ? WHERE id = ?"),
    markPaid: db.prepare("UPDATE orders SET payment_status = 'paid', status = 'Received', paid_at = ? WHERE id = ? AND payment_status = 'pending'"),
    markCancelled: db.prepare("UPDATE orders SET payment_status = 'cancelled', status = 'Cancelled' WHERE id = ? AND payment_status = 'pending'"),
    giveStock: db.prepare("UPDATE products SET stock = stock + ? WHERE workspace_id = ? AND id = ?"),
    pendingOrders: db.prepare("SELECT * FROM orders WHERE workspace_id = ? AND payment_status = 'pending'"),
    userCount: db.prepare("SELECT COUNT(*) AS n FROM users WHERE workspace_id = ?"),
    userByEmail: db.prepare("SELECT * FROM users WHERE workspace_id = ? AND email = ?"),
    insertUser: db.prepare("INSERT INTO users (id, workspace_id, name, email, salt, hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"),
    deleteWorkspace: db.prepare("DELETE FROM workspaces WHERE id = ?"),
  };

  const clientIp = (req) =>
    (trustProxy && String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim()) || req.socket.remoteAddress || "unknown";

  const isHttps = (req) =>
    secureCookies === true || (secureCookies === "auto" && (req.socket.encrypted || (trustProxy && req.headers["x-forwarded-proto"] === "https")));

  function setCookie(req, res, value, maxAgeSeconds) {
    const parts = [`${COOKIE}=${value}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAgeSeconds}`];
    if (isHttps(req)) parts.push("Secure");
    res.setHeader("Set-Cookie", parts.join("; "));
  }

  /** Finds this browser's session, creating a new seeded workspace when there is none. */
  function context(req, res, { create = true } = {}) {
    const sid = parseCookies(req.headers.cookie)[COOKIE];
    const row = sid ? q.session.get(sid) : undefined;
    const t = now();
    if (row && t - Number(row.last_seen) < WORKSPACE_TTL) {
      if (t - Number(row.last_seen) > 60 * 1000) {
        q.touch.run(t, row.workspace_id);
        setCookie(req, res, row.id, WORKSPACE_TTL / 1000);
      }
      return { sid: row.id, ws: row.workspace_id, userId: row.user_id, role: row.role, name: row.name, email: row.email };
    }
    if (!create) return null;
    if (!workspaceLimiter.allow(clientIp(req))) throw new HttpError(429, "Too many new sessions from this address. Try again later.");
    const ws = randomUUID();
    const newSid = randomBytes(32).toString("base64url");
    transaction(db, () => {
      q.newWorkspace.run(ws, t, t);
      seedProducts(db, ws);
      q.newSession.run(newSid, ws, t);
    });
    setCookie(req, res, newSid, WORKSPACE_TTL / 1000);
    return { sid: newSid, ws, userId: null, role: null, name: null, email: null };
  }

  function requireAdmin(ctx) {
    if (ctx.role !== "admin") throw new HttpError(403, "This needs the staff role.");
  }

  /** Cart and checkout are for shoppers only; staff manage the shop instead. */
  function requireShopper(ctx) {
    if (ctx.role === "admin") throw new HttpError(403, "Staff accounts cannot shop. Sign out to shop as a customer.");
  }

  function cartSummary(ws, delivery = "door") {
    const lines = q.cart
      .all(ws)
      .map((r) => ({ id: r.product_id, qty: Math.min(Number(r.qty), Number(r.stock)), product: productJson(r) }))
      .filter((l) => l.qty > 0);
    const subtotalSen = lines.reduce((s, l) => s + Math.round(l.product.price * 100) * l.qty, 0);
    const deliverySen =
      lines.length === 0 || delivery === "collect" || subtotalSen >= BUSINESS.freeDeliveryFrom * 100 ? 0 : BUSINESS.deliveryFee * 100;
    return {
      lines,
      count: lines.reduce((n, l) => n + l.qty, 0),
      subtotal: sen(subtotalSen),
      deliveryFee: sen(deliverySen),
      total: sen(subtotalSen + deliverySen),
    };
  }

  function orderJson(o) {
    return {
      id: o.id,
      createdAt: new Date(Number(o.created_at)).toISOString(),
      status: o.status,
      delivery: o.delivery,
      payment: o.payment,
      contact: { name: o.name, phone: o.phone, address: o.address, note: o.note },
      paymentStatus: o.payment_status,
      lines: q.lines.all(o.id).map((l) => ({ id: l.product_id, name: l.name, price: sen(l.price_sen), qty: Number(l.qty) })),
      subtotal: sen(o.subtotal_sen),
      deliveryFee: sen(o.delivery_sen),
      total: sen(o.total_sen),
    };
  }

  function productInput(body) {
    const category = String(body.category ?? "");
    if (!CATEGORIES[category]) throw new HttpError(400, "Choose a category.", "category");
    const image = String(body.image ?? "");
    if (!PHOTOS.includes(image)) throw new HttpError(400, "Choose one of the listed photos.", "image");
    return {
      name: text(body.name, "name", "Name", { max: 80 }),
      category,
      priceSen: priceToSen(body.price, "price"),
      stock: int(body.stock, "stock", "Stock", 0, 9999),
      description: text(body.description, "description", "Description", { max: 400 }),
      image,
      imageAlt: text(body.imageAlt, "imageAlt", "Photo description", { max: 140 }),
    };
  }

  async function hashPassword(password, salt) {
    return (await scrypt(password, salt, 32)).toString("hex");
  }

  // The staff password is only ever held as a salted scrypt hash.
  const staffSalt = randomBytes(16).toString("hex");
  const staffCredential = hashPassword(staffPassword, staffSalt).then((hash) => ({ salt: staffSalt, hash }));

  // ---------- card payments (Stripe test mode) ----------

  // Stripe's minimum Checkout lifetime is 30 minutes; 32 leaves room for clock and network delay.
  const PAY_WINDOW_SECONDS = 32 * 60;
  // After this, no Checkout Session for the order can still be payable, so the hold can be released safely.
  const SAFE_RELEASE_MS = (PAY_WINDOW_SECONDS + 3 * 60) * 1000;
  const siteOrigin = () => publicUrl.replace(/\/$/, "");

  /** Cancels an unpaid card order: stock goes back on the shelf and the items back into the cart. */
  function releaseOrder(order) {
    transaction(db, () => {
      if (!Number(q.markCancelled.run(order.id).changes)) return;
      for (const l of q.lines.all(order.id)) {
        q.giveStock.run(l.qty, order.workspace_id, l.product_id);
        const inCart = Number(q.cartQty.get(order.workspace_id, l.product_id)?.qty ?? 0);
        if (q.product.get(order.workspace_id, l.product_id)) q.upsertCart.run(order.workspace_id, l.product_id, inCart + Number(l.qty));
      }
    });
  }

  /**
   * Asks Stripe about a pending card order and records the answer. Never trusts the browser.
   * Returns "paid", "released", "open" or "unknown". A hold is only released when Stripe says the
   * session expired, or when no session can still be payable.
   */
  async function checkPayment(order) {
    if (!order || order.payment_status !== "pending") return order?.payment_status ?? "unknown";
    if (!order.stripe_session_id) {
      // The session may have been created even though we never got its id; wait out its lifetime.
      if (now() - Number(order.created_at) > SAFE_RELEASE_MS) { releaseOrder(order); return "released"; }
      return "unknown";
    }
    if (!stripe) return "unknown";
    try {
      const session = await stripe.retrieveCheckoutSession(order.stripe_session_id);
      if (session.payment_status === "paid") { q.markPaid.run(now(), order.id); return "paid"; }
      if (session.status === "expired") { releaseOrder(order); return "released"; }
      return "open";
    } catch (err) {
      console.error("Stripe check failed:", err.message);
      return "unknown";
    }
  }

  async function syncPayment(order) {
    if (!order) return order;
    await checkPayment(order);
    return q.order.get(order.workspace_id, order.id);
  }

  /** Background check of every held card order, across workspaces. */
  async function sweepPayments() {
    const rows = db.prepare("SELECT * FROM orders WHERE payment_status = 'pending' AND created_at < ?").all(now() - 60 * 1000);
    for (const row of rows) await checkPayment(row);
  }

  // ---------- routes ----------

  const routes = [
    ["GET", /^\/api\/session$/, (ctx) => ({
      signedIn: Boolean(ctx.userId),
      role: ctx.role,
      name: ctx.name,
      email: ctx.email,
      cartCount: cartSummary(ctx.ws).count,
      cardPayments: Boolean(stripe),
      workspaceHours: BUSINESS.workspaceHours,
    })],

    ["GET", /^\/api\/products$/, (ctx, req, url) => {
      const cat = url.searchParams.get("category");
      const term = (url.searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 80);
      const sort = url.searchParams.get("sort") ?? "position";
      let list = q.products.all(ctx.ws).map(productJson);
      if (cat && CATEGORIES[cat]) list = list.filter((p) => p.category === cat);
      if (term) list = list.filter((p) => `${p.name} ${p.description} ${p.sku}`.toLowerCase().includes(term));
      const sorters = {
        name: (a, b) => a.name.localeCompare(b.name),
        "price-asc": (a, b) => a.price - b.price,
        "price-desc": (a, b) => b.price - a.price,
      };
      if (sorters[sort]) list.sort(sorters[sort]);
      return { products: list };
    }],

    ["GET", /^\/api\/products\/([\w-]+)$/, (ctx, req, url, [id]) => {
      const row = q.product.get(ctx.ws, id);
      if (!row) throw new HttpError(404, "Product not found.");
      return { product: productJson(row) };
    }],

    ["POST", /^\/api\/products$/, (ctx, req, url, params, body) => {
      requireAdmin(ctx);
      const input = productInput(body);
      const { n, maxPos } = q.productCount.get(ctx.ws);
      if (Number(n) >= LIMITS.productsPerWorkspace) throw new HttpError(409, `The catalogue holds at most ${LIMITS.productsPerWorkspace} products.`);
      const base = slugify(input.name) || "product";
      let id = base;
      for (let i = 2; q.product.get(ctx.ws, id); i++) id = `${base}-${i}`;
      const nums = q.skus.all(ctx.ws).map((r) => Number(String(r.sku).replace(/\D/g, "")) || 0);
      const sku = `TH-${Math.max(100, ...nums) + 1}`;
      q.insertProduct.run(ctx.ws, id, sku, input.name, input.category, input.priceSen, input.stock, input.image, input.imageAlt, input.description, "{}", Number(maxPos) + 1);
      return [201, { product: productJson(q.product.get(ctx.ws, id)) }];
    }],

    ["PUT", /^\/api\/products\/([\w-]+)$/, (ctx, req, url, [id], body) => {
      requireAdmin(ctx);
      if (!q.product.get(ctx.ws, id)) throw new HttpError(404, "Product not found.");
      const i = productInput(body);
      q.updateProduct.run(i.name, i.category, i.priceSen, i.stock, i.image, i.imageAlt, i.description, ctx.ws, id);
      return { product: productJson(q.product.get(ctx.ws, id)) };
    }],

    ["DELETE", /^\/api\/products\/([\w-]+)$/, (ctx, req, url, [id]) => {
      requireAdmin(ctx);
      if (!Number(q.deleteProduct.run(ctx.ws, id).changes)) throw new HttpError(404, "Product not found.");
      q.deleteCartLine.run(ctx.ws, id);
      return { ok: true };
    }],

    ["POST", /^\/api\/admin\/reset-catalogue$/, (ctx) => {
      requireAdmin(ctx);
      transaction(db, () => {
        q.deleteProducts.run(ctx.ws);
        seedProducts(db, ctx.ws);
        q.orphanCart.run(ctx.ws, ctx.ws);
      });
      return { products: q.products.all(ctx.ws).map(productJson) };
    }],

    ["GET", /^\/api\/cart$/, (ctx, req, url) => cartSummary(ctx.ws, url.searchParams.get("delivery") === "collect" ? "collect" : "door")],

    ["POST", /^\/api\/cart\/items$/, (ctx, req, url, params, body) => {
      requireShopper(ctx);
      const id = text(body.productId, "productId", "Product", { max: 80 });
      const qty = int(body.qty, "qty", "Quantity", 1, LIMITS.maxQtyPerLine);
      const product = q.product.get(ctx.ws, id);
      if (!product) throw new HttpError(404, "Product not found.");
      const current = Number(q.cartQty.get(ctx.ws, id)?.qty ?? 0);
      const next = Math.min(current + qty, Number(product.stock), LIMITS.maxQtyPerLine);
      if (next <= current) {
        throw new HttpError(409, Number(product.stock) === 0 ? "This product is out of stock." : `Only ${product.stock} in stock, and they are already in your cart.`, "qty");
      }
      q.upsertCart.run(ctx.ws, id, next);
      return { added: next - current, cart: cartSummary(ctx.ws) };
    }],

    ["PUT", /^\/api\/cart\/items\/([\w-]+)$/, (ctx, req, url, [id], body) => {
      requireShopper(ctx);
      const qty = int(body.qty, "qty", "Quantity", 0, LIMITS.maxQtyPerLine);
      const product = q.product.get(ctx.ws, id);
      if (!product || qty === 0) q.deleteCartLine.run(ctx.ws, id);
      else q.upsertCart.run(ctx.ws, id, Math.min(qty, Number(product.stock)));
      return { cart: cartSummary(ctx.ws) };
    }],

    ["DELETE", /^\/api\/cart\/items\/([\w-]+)$/, (ctx, req, url, [id]) => {
      requireShopper(ctx);
      q.deleteCartLine.run(ctx.ws, id);
      return { cart: cartSummary(ctx.ws) };
    }],

    ["POST", /^\/api\/orders$/, async (ctx, req, url, params, body) => {
      requireShopper(ctx);
      const delivery = body.delivery === "collect" ? "collect" : body.delivery === "door" ? "door" : null;
      if (!delivery) throw new HttpError(400, "Choose a delivery method.", "delivery");
      const payment = body.payment === "card" && stripe ? "card" : body.payment === "cod" ? "cod" : null;
      if (!payment) throw new HttpError(400, stripe ? "Choose a payment method." : "Only cash on delivery is available.", "payment");
      if (body.agree !== true) throw new HttpError(400, "Tick the box to accept the terms before placing the order.", "agree");
      const contact = {
        name: text(body.name, "name", "Full name", { max: 80 }),
        phone: text(body.phone, "phone", "Phone number", {
          min: 9, max: 15, pattern: /^[0-9+\-\s]+$/, message: "Enter a phone number of 9 to 15 digits, for example 012-345 6789.",
        }),
        address: delivery === "door" ? text(body.address, "address", "Delivery address", { max: 300 }) : "",
        note: text(body.note, "note", "Note", { max: 140, required: false }),
      };
      const id = `TH-${now().toString(36).toUpperCase()}${randomBytes(2).toString("hex").toUpperCase()}`;
      transaction(db, () => {
        if (Number(q.orderCount.get(ctx.ws).n) >= LIMITS.ordersPerWorkspace) throw new HttpError(409, "This session has reached its order limit.");
        const rows = q.cart.all(ctx.ws);
        if (rows.length === 0) throw new HttpError(400, "Your cart is empty.");
        for (const r of rows) {
          if (Number(r.qty) > Number(r.stock)) {
            throw new HttpError(409, Number(r.stock) === 0 ? `${r.name} is now out of stock. Remove it from your cart.` : `Only ${r.stock} of ${r.name} left. Lower the quantity in your cart.`);
          }
        }
        const subtotalSen = rows.reduce((s, r) => s + Number(r.price_sen) * Number(r.qty), 0);
        const deliverySen = delivery === "collect" || subtotalSen >= BUSINESS.freeDeliveryFrom * 100 ? 0 : BUSINESS.deliveryFee * 100;
        q.insertOrder.run(id, ctx.ws, ctx.userId, now(), payment === "card" ? "Awaiting payment" : "Received", delivery, payment, contact.name, contact.phone, contact.address, contact.note, subtotalSen, deliverySen, subtotalSen + deliverySen);
        q.setPayment.run(payment === "card" ? "pending" : "due", id);
        for (const r of rows) {
          q.insertLine.run(id, r.product_id, r.name, r.price_sen, r.qty);
          q.takeStock.run(r.qty, ctx.ws, r.product_id, r.qty);
        }
        q.clearCart.run(ctx.ws);
      });
      if (payment === "cod") return [201, { order: orderJson(q.order.get(ctx.ws, id)) }];

      // Card: stock is held while the customer pays on Stripe's hosted page. Amounts come from the database.
      const order = q.order.get(ctx.ws, id);
      const origin = siteOrigin();
      const lineItems = q.lines.all(id).map((l) => ({ quantity: Number(l.qty), price_data: { currency: "myr", unit_amount: Number(l.price_sen), product_data: { name: l.name } } }));
      if (Number(order.delivery_sen) > 0) lineItems.push({ quantity: 1, price_data: { currency: "myr", unit_amount: Number(order.delivery_sen), product_data: { name: "Delivery" } } });
      const checkoutParams = {
        mode: "payment",
        payment_method_types: ["card"],
        line_items: lineItems,
        client_reference_id: id,
        metadata: { order_id: id },
        success_url: `${origin}/order.html?id=${encodeURIComponent(id)}`,
        cancel_url: `${origin}/checkout.html?cancelled=${encodeURIComponent(id)}`,
        expires_at: Math.floor(now() / 1000) + PAY_WINDOW_SECONDS,
      };
      // The idempotency key makes a retry return the same session if the first call did reach Stripe.
      const options = { idempotencyKey: `checkout-${id}` };
      let session = null;
      for (let attempt = 0; attempt < 2 && !session; attempt++) {
        try {
          session = await stripe.createCheckoutSession(checkoutParams, options);
        } catch (err) {
          console.error("Stripe checkout failed:", err.message);
          if (err.definite) {
            // Stripe answered with an error, so no session exists: give the cart back now.
            releaseOrder(order);
            throw new HttpError(502, "Card payment could not start. Your cart is unchanged. Try again, or choose cash on delivery.");
          }
        }
      }
      if (!session) {
        // Stripe never answered. A session might exist, so the hold stays until it would have expired.
        throw new HttpError(502, "Card payment could not start because Stripe did not respond. No payment was taken. Your items return to your cart within 35 minutes.");
      }
      q.setSession.run(session.id, id);
      return [201, { order: orderJson(q.order.get(ctx.ws, id)), checkoutUrl: session.url }];
    }],

    // The customer came back from Stripe without paying. Stripe is asked first, so a paid order is never cancelled.
    ["POST", /^\/api\/orders\/([\w-]+)\/cancel-payment$/, async (ctx, req, url, [id]) => {
      let row = q.order.get(ctx.ws, id);
      if (!row || (row.user_id ?? null) !== (ctx.userId ?? null)) throw new HttpError(404, "Order not found.");
      let state = await checkPayment(row);
      if (state === "open") {
        try {
          await stripe.expireCheckoutSession(row.stripe_session_id);
        } catch (err) {
          console.error("Stripe expire failed:", err.message);
        }
        state = await checkPayment(q.order.get(ctx.ws, id));
      }
      if (state === "open" || state === "unknown") {
        // Without Stripe's confirmation the session might still be paid, so the order stays on hold.
        throw new HttpError(503, "We could not confirm the cancellation with Stripe yet. No payment was taken; your order is on hold. Try again in a minute.");
      }
      return { order: orderJson(q.order.get(ctx.ws, id)), cart: cartSummary(ctx.ws) };
    }],

    // Staff see every order in the workspace; customers and guests only their own.
    ["GET", /^\/api\/orders$/, async (ctx) => {
      await Promise.all(q.pendingOrders.all(ctx.ws).map(checkPayment));
      const rows = ctx.role === "admin" ? q.ordersAll.all(ctx.ws) : q.ordersFor.all(ctx.ws, ctx.userId);
      return { orders: rows.map(orderJson) };
    }],

    ["GET", /^\/api\/orders\/([\w-]+)$/, async (ctx, req, url, [id]) => {
      const found = q.order.get(ctx.ws, id);
      // Staff see every order in the workspace; everyone else only their own (guests: orders placed while signed out).
      if (!found || (ctx.role !== "admin" && (found.user_id ?? null) !== (ctx.userId ?? null))) throw new HttpError(404, "Order not found.");
      return { order: orderJson(await syncPayment(found)) };
    }],

    ["PATCH", /^\/api\/orders\/([\w-]+)$/, (ctx, req, url, [id], body) => {
      requireAdmin(ctx);
      if (!ORDER_STATUSES.includes(body.status)) throw new HttpError(400, "Choose a listed status.", "status");
      const current = q.order.get(ctx.ws, id);
      if (!current) throw new HttpError(404, "Order not found.");
      if (current.payment_status === "pending") throw new HttpError(409, "Wait for the card payment to finish before changing this order.", "status");
      q.setStatus.run(body.status, ctx.ws, id);
      return { order: orderJson(q.order.get(ctx.ws, id)) };
    }],

    ["POST", /^\/api\/auth\/register$/, async (ctx, req, url, params, body) => {
      const name = text(body.name, "name", "Name", { max: 80 });
      const email = text(body.email, "email", "Email", { max: 120, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email address." }).toLowerCase();
      const password = typeof body.password === "string" ? body.password : "";
      if (password.length < 8 || password.length > 200) throw new HttpError(400, "Use at least 8 characters.", "password");
      if (body.agree !== true) throw new HttpError(400, "Tick the box to create an account.", "agree");
      if (Number(q.userCount.get(ctx.ws).n) >= LIMITS.usersPerWorkspace) throw new HttpError(409, "This session has reached its account limit.");
      if (q.userByEmail.get(ctx.ws, email)) throw new HttpError(409, "An account with this email already exists.", "email");
      const salt = randomBytes(16).toString("hex");
      const id = randomUUID();
      q.insertUser.run(id, ctx.ws, name, email, salt, await hashPassword(password, salt), now());
      q.setIdentity.run(id, "customer", name, email, ctx.sid);
      return [201, { name, email, role: "customer" }];
    }],

    ["POST", /^\/api\/auth\/login$/, async (ctx, req, url, params, body) => {
      if (!loginLimiter.allow(clientIp(req))) throw new HttpError(429, "Too many sign-in attempts. Wait a few minutes and try again.");
      const email = String(body.email ?? "").trim().toLowerCase();
      const password = typeof body.password === "string" ? body.password : "";
      const user = q.userByEmail.get(ctx.ws, email);
      const hash = await hashPassword(password, user?.salt ?? "no-user-salt");
      if (!user || !timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(user.hash, "hex"))) {
        throw new HttpError(401, "Email or password is incorrect.");
      }
      q.setIdentity.run(user.id, "customer", user.name, user.email, ctx.sid);
      return { name: user.name, email: user.email, role: "customer" };
    }],

    ["POST", /^\/api\/auth\/staff$/, async (ctx, req, url, params, body) => {
      if (!loginLimiter.allow(clientIp(req))) throw new HttpError(429, "Too many sign-in attempts. Wait a few minutes and try again.");
      const email = String(body.email ?? "").trim().toLowerCase();
      const password = typeof body.password === "string" ? body.password : "";
      const { salt, hash: expected } = await staffCredential;
      const hash = Buffer.from(await hashPassword(password, salt), "hex");
      const emailOk = email === staffEmail;
      if (!timingSafeEqual(hash, Buffer.from(expected, "hex")) || !emailOk) {
        throw new HttpError(401, "Staff email or password is incorrect.");
      }
      q.setIdentity.run("staff", "admin", "Staff", staffEmail, ctx.sid);
      return { role: "admin" };
    }],

    // A ready-made customer for quick browsing. Never grants the staff role.
    ["POST", /^\/api\/auth\/sample-customer$/, (ctx) => {
      q.setIdentity.run("sample-customer", "customer", "Sample customer", null, ctx.sid);
      return { role: "customer" };
    }],

    ["POST", /^\/api\/auth\/logout$/, (ctx) => {
      q.setIdentity.run(null, null, null, null, ctx.sid);
      return { ok: true };
    }],
  ];

  // ---------- plumbing ----------

  function send(res, status, body) {
    const json = JSON.stringify(body);
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...SECURITY_HEADERS });
    res.end(json);
  }

  async function readJson(req) {
    const type = String(req.headers["content-type"] ?? "");
    if (!type.startsWith("application/json")) throw new HttpError(415, "Send JSON.");
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BODY) throw new HttpError(413, "Request too large.");
      chunks.push(chunk);
    }
    if (size === 0) return {};
    try {
      const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
      return value;
    } catch {
      throw new HttpError(400, "Invalid JSON.");
    }
  }

  /** Blocks cross-site writes: the cookie is SameSite=Lax, and Origin must match when sent. */
  function checkSameOrigin(req) {
    if (req.headers["sec-fetch-site"] === "cross-site") throw new HttpError(403, "Cross-site request blocked.");
    const origin = req.headers.origin;
    if (origin) {
      const proto = isHttps(req) ? "https" : "http";
      if (origin !== `${proto}://${req.headers.host}`) throw new HttpError(403, "Cross-site request blocked.");
    }
  }

  async function handleApi(req, res, url) {
    const method = req.method;
    if (method === "DELETE" && url.pathname === "/api/me") {
      checkSameOrigin(req);
      const ctx = context(req, res, { create: false });
      if (ctx) q.deleteWorkspace.run(ctx.ws);
      setCookie(req, res, "", 0);
      return send(res, 200, { ok: true });
    }
    for (const [m, pattern, handler] of routes) {
      const match = url.pathname.match(pattern);
      if (!match) continue;
      if (m !== method) continue;
      const unsafe = method !== "GET";
      if (unsafe) {
        checkSameOrigin(req);
        if (!writeLimiter.allow(clientIp(req))) throw new HttpError(429, "Too many requests. Slow down a little.");
      }
      const body = unsafe && method !== "DELETE" ? await readJson(req) : {};
      const ctx = context(req, res);
      const result = await handler(ctx, req, url, match.slice(1), body);
      const [status, payload] = Array.isArray(result) ? result : [200, result];
      return send(res, status, payload);
    }
    const known = routes.some(([, pattern]) => pattern.test(url.pathname));
    throw new HttpError(known ? 405 : 404, known ? "Method not allowed." : "Not found.");
  }

  async function serveStatic(req, res, url) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD", ...SECURITY_HEADERS });
      return res.end();
    }
    let path;
    try {
      path = decodeURIComponent(url.pathname);
    } catch {
      path = "/";
    }
    if (path.endsWith("/")) path += "index.html";
    const file = normalize(join(staticDir, path));
    if (!file.startsWith(staticDir + sep) || path.includes("\0")) {
      res.writeHead(403, SECURITY_HEADERS);
      return res.end();
    }
    try {
      const body = await readFile(file);
      const ext = extname(file);
      res.writeHead(200, {
        "Content-Type": CONTENT_TYPES[ext] ?? "application/octet-stream",
        "Cache-Control": [".html", ".css", ".js"].includes(ext) ? "no-cache" : "public, max-age=86400",
        ...SECURITY_HEADERS,
      });
      res.end(req.method === "HEAD" ? undefined : body);
    } catch {
      const body = await readFile(join(staticDir, "404.html"));
      res.writeHead(404, { "Content-Type": CONTENT_TYPES[".html"], ...SECURITY_HEADERS });
      res.end(req.method === "HEAD" ? undefined : body);
    }
  }

  async function handle(req, res) {
    const url = new URL(req.url, "http://localhost");
    try {
      if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);
      return await serveStatic(req, res, url);
    } catch (err) {
      if (err instanceof HttpError) return send(res, err.status, { error: err.message, field: err.field });
      console.error(err);
      return send(res, 500, { error: "Something went wrong on the server." });
    }
  }

  function maintenance() {
    loginLimiter.sweep();
    workspaceLimiter.sweep();
    writeLimiter.sweep();
    return purgeIdleWorkspaces(db, now() - WORKSPACE_TTL);
  }

  return { handle, maintenance, sweepPayments };
}
