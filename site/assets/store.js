// Data layer for the demo store. Everything lives in this browser's
// localStorage: there is no server, no payment processing and no tracking.

const KEYS = {
  products: "th.products.v1",
  cart: "th.cart.v1",
  users: "th.users.v1",
  session: "th.session.v1",
  orders: "th.orders.v1",
  notice: "th.storageNotice.v1",
};

export const BUSINESS = {
  name: "Tukang Hardware",
  status: "Student portfolio demo. Not a registered business and not a real shop.",
  country: "Malaysia",
  currency: "MYR",
  contactUrl: "https://github.com/AfifJZ/ShoppingSystemDemo/issues",
  sourceUrl: "https://github.com/AfifJZ/ShoppingSystemDemo",
  deliveryFee: 8,
  freeDeliveryFrom: 150,
};

export const CATEGORIES = {
  hand: "Hand tools",
  measure: "Measuring and cutting",
  fasteners: "Fasteners",
  office: "Office and workshop",
};

const SEED_PRODUCTS = [
  {
    id: "claw-hammer-16oz",
    name: "Claw hammer, 16 oz",
    category: "hand",
    price: 32.9,
    stock: 24,
    image: "img/hammer.jpg",
    imageAlt: "Steel claw hammer with a worn head and rubber grip",
    description: "Forged steel head with a curved claw for pulling nails. A general size for framing, furniture repair and hanging fixtures.",
    specs: { "Head weight": "16 oz (about 450 g)", "Overall length": "330 mm", "Handle": "Steel shaft, rubber grip" },
  },
  {
    id: "adjustable-wrench-10in",
    name: "Adjustable wrench, 10 in",
    category: "hand",
    price: 27.5,
    stock: 18,
    image: "img/wrenchadjustable.jpg",
    imageAlt: "Chrome adjustable wrench lying on a grey surface",
    description: "Chrome vanadium wrench with a thumb-wheel jaw. Fits nuts and bolts up to about 30 mm across flats.",
    specs: { "Length": "250 mm", "Max jaw opening": "30 mm", "Material": "Chrome vanadium steel" },
  },
  {
    id: "ratchet-ring-spanner",
    name: "Ratcheting ring spanner, 13 x 17 mm",
    category: "hand",
    price: 19.9,
    stock: 30,
    image: "img/wrench.jpg",
    imageAlt: "Double-ended ratcheting ring spanner on a white background",
    description: "Offset double ring spanner with a ratchet in each end, so you can turn a nut without lifting the tool off it.",
    specs: { "Sizes": "13 mm and 17 mm", "Ratchet": "72 teeth, 5 degree swing", "Finish": "Polished chrome" },
  },
  {
    id: "pipe-wrench-14in",
    name: "Pipe wrench, 14 in",
    category: "hand",
    price: 45.0,
    stock: 6,
    image: "img/vaultpipe.jpg",
    imageAlt: "Red cast iron pipe wrench with serrated jaws",
    description: "Cast iron body with serrated jaws that bite harder as you turn. For gripping round pipe and fittings in plumbing work.",
    specs: { "Length": "350 mm", "Pipe capacity": "Up to 50 mm diameter", "Body": "Cast iron, painted" },
  },
  {
    id: "flat-screwdriver-6mm",
    name: "Flat screwdriver, 6 x 150 mm",
    category: "hand",
    price: 8.9,
    stock: 35,
    image: "img/screwdriver.jpg",
    imageAlt: "Flat-head screwdriver with a clear red and blue handle",
    description: "Slotted screwdriver with a hardened tip and a cellulose acetate handle that resists oil and solvents.",
    specs: { "Tip": "6 mm flat", "Blade length": "150 mm", "Handle": "Cellulose acetate" },
  },
  {
    id: "tape-measure-5m",
    name: "Tape measure, 5 m",
    category: "measure",
    price: 15.9,
    stock: 40,
    image: "img/measuretape.jpg",
    imageAlt: "Blue and red tape measure with the yellow blade pulled out",
    description: "Locking 19 mm blade marked in millimetres and inches, with a belt clip and a rubber-covered case.",
    specs: { "Length": "5 m", "Blade width": "19 mm", "Markings": "Metric and imperial" },
  },
  {
    id: "utility-knife-18mm",
    name: "Snap-off utility knife, 18 mm",
    category: "measure",
    price: 6.5,
    stock: 55,
    image: "img/boxcutter.jpg",
    imageAlt: "Orange snap-off utility knife with the blade extended",
    description: "Slide-lock cutter with snap-off segments, so a fresh edge is one break away. For cartons, drywall and vinyl.",
    specs: { "Blade width": "18 mm", "Lock": "Slide lock", "Spare blades": "Not included" },
  },
  {
    id: "wood-screws-assorted",
    name: "Countersunk wood screws, 200 pack",
    category: "fasteners",
    price: 12.9,
    stock: 3,
    image: "img/screws.jpg",
    imageAlt: "Five zinc-plated countersunk wood screws of different lengths",
    description: "Zinc-plated Pozidriv screws in four lengths for general woodwork. Partial thread for pulling boards together.",
    specs: { "Gauge": "4.0 mm", "Lengths": "30, 40, 50 and 60 mm", "Drive": "PZ2" },
  },
  {
    id: "desk-stapler",
    name: "Desk stapler, 20 sheet",
    category: "office",
    price: 14.5,
    stock: 20,
    image: "img/stapler.jpg",
    imageAlt: "Black full-strip desk stapler",
    description: "Full-strip metal stapler for the workshop office. Takes standard 24/6 and 26/6 staples.",
    specs: { "Capacity": "20 sheets of 80 gsm paper", "Staples": "24/6, 26/6", "Base": "Non-slip rubber" },
  },
  {
    id: "two-hole-punch",
    name: "Two-hole paper punch",
    category: "office",
    price: 11.9,
    stock: 15,
    image: "img/perforator.jpg",
    imageAlt: "Black two-hole paper punch with a paper guide",
    description: "Punches two 6 mm holes at 80 mm spacing for standard ring binders. Sliding paper guide for A4 and A5.",
    specs: { "Capacity": "16 sheets of 80 gsm paper", "Hole spacing": "80 mm", "Hole size": "6 mm" },
  },
];

// ---------- storage helpers ----------

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent("store:change", { detail: { key } }));
}

// ---------- products ----------

export function getProducts() {
  return read(KEYS.products, null) ?? structuredClone(SEED_PRODUCTS);
}

export function getProduct(id) {
  return getProducts().find((p) => p.id === id) ?? null;
}

export function saveProduct(product) {
  const products = getProducts();
  const i = products.findIndex((p) => p.id === product.id);
  if (i === -1) products.push(product);
  else products[i] = product;
  write(KEYS.products, products);
}

export function deleteProduct(id) {
  write(KEYS.products, getProducts().filter((p) => p.id !== id));
  write(KEYS.cart, getCart().filter((l) => l.id !== id));
}

export function slugify(text) {
  return text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

// ---------- cart ----------

export function getCart() {
  return read(KEYS.cart, []);
}

export function cartCount() {
  return getCart().reduce((n, l) => n + l.qty, 0);
}

export function addToCart(id, qty) {
  const product = getProduct(id);
  if (!product) throw new Error("Product not found.");
  const cart = getCart();
  const line = cart.find((l) => l.id === id);
  const current = line ? line.qty : 0;
  const next = Math.min(current + qty, product.stock);
  if (next <= current) throw new Error(`Only ${product.stock} in stock.`);
  if (line) line.qty = next;
  else cart.push({ id, qty: next });
  write(KEYS.cart, cart);
  return next - current;
}

export function setCartQty(id, qty) {
  const product = getProduct(id);
  let cart = getCart();
  if (!product || qty <= 0) cart = cart.filter((l) => l.id !== id);
  else cart = cart.map((l) => (l.id === id ? { ...l, qty: Math.min(qty, product.stock) } : l));
  write(KEYS.cart, cart);
}

export function clearCart() {
  write(KEYS.cart, []);
}

/** Cart lines joined with current product data, plus totals. */
export function cartSummary(delivery = "door") {
  const lines = getCart()
    .map((l) => ({ ...l, product: getProduct(l.id) }))
    .filter((l) => l.product)
    // Clamp to current stock: the admin view can lower stock after items were added.
    .map((l) => ({ ...l, qty: Math.min(l.qty, l.product.stock) }))
    .filter((l) => l.qty > 0);
  const subtotal = round(lines.reduce((s, l) => s + l.product.price * l.qty, 0));
  const deliveryFee =
    lines.length === 0 || delivery === "collect" || subtotal >= BUSINESS.freeDeliveryFrom ? 0 : BUSINESS.deliveryFee;
  return { lines, subtotal, deliveryFee, total: round(subtotal + deliveryFee) };
}

// ---------- accounts ----------
// Passwords are never stored. A salted PBKDF2 hash is kept instead, which is
// still only a demo: real accounts belong on a server.

async function hashPassword(password, salt) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 100000, hash: "SHA-256" },
    key,
    256,
  );
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function getUsers() {
  return read(KEYS.users, []);
}

export async function register({ name, email, password }) {
  email = email.trim().toLowerCase();
  if (getUsers().some((u) => u.email === email)) throw new Error("An account with this email already exists in this browser.");
  const salt = crypto.randomUUID();
  const user = { id: crypto.randomUUID(), name: name.trim(), email, salt, hash: await hashPassword(password, salt), createdAt: new Date().toISOString() };
  write(KEYS.users, [...getUsers(), user]);
  startSession({ role: "customer", userId: user.id, name: user.name, email });
}

export async function signIn(email, password) {
  email = email.trim().toLowerCase();
  const user = getUsers().find((u) => u.email === email);
  if (!user || (await hashPassword(password, user.salt)) !== user.hash) throw new Error("Email or password is incorrect.");
  startSession({ role: "customer", userId: user.id, name: user.name, email });
}

export function signInDemo(role) {
  if (role === "admin") startSession({ role: "admin", userId: "demo-admin", name: "Demo admin", email: "" });
  else startSession({ role: "customer", userId: "demo-customer", name: "Demo customer", email: "" });
}

function startSession(session) {
  write(KEYS.session, session);
}

export function getSession() {
  return read(KEYS.session, null);
}

export function signOut() {
  localStorage.removeItem(KEYS.session);
  window.dispatchEvent(new CustomEvent("store:change", { detail: { key: KEYS.session } }));
}

// ---------- orders ----------

export function getOrders() {
  return read(KEYS.orders, []);
}

export function getOrdersFor(userId) {
  return getOrders().filter((o) => o.userId === userId);
}

export function getOrder(id) {
  return getOrders().find((o) => o.id === id) ?? null;
}

export function placeOrder({ contact, delivery, payment }) {
  const summary = cartSummary(delivery);
  if (summary.lines.length === 0) throw new Error("Your cart is empty.");
  const session = getSession();
  const order = {
    id: "TH-" + Date.now().toString(36).toUpperCase(),
    createdAt: new Date().toISOString(),
    userId: session?.userId ?? null,
    contact,
    delivery,
    payment,
    status: "Received (demo)",
    lines: summary.lines.map((l) => ({ id: l.id, name: l.product.name, price: l.product.price, qty: l.qty })),
    subtotal: summary.subtotal,
    deliveryFee: summary.deliveryFee,
    total: summary.total,
  };
  // Reduce stock so the admin view reflects the sale.
  const products = getProducts().map((p) => {
    const line = summary.lines.find((l) => l.id === p.id);
    return line ? { ...p, stock: Math.max(0, p.stock - line.qty) } : p;
  });
  write(KEYS.products, products);
  write(KEYS.orders, [order, ...getOrders()]);
  clearCart();
  return order;
}

export function setOrderStatus(id, status) {
  write(KEYS.orders, getOrders().map((o) => (o.id === id ? { ...o, status } : o)));
}

// ---------- privacy controls ----------

export function storageNoticeSeen() {
  return read(KEYS.notice, false);
}

export function markStorageNoticeSeen() {
  write(KEYS.notice, true);
}

/** Removes every key this site has written to localStorage. */
export function deleteAllData() {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
  window.dispatchEvent(new CustomEvent("store:change", { detail: { key: "*" } }));
}

export function resetCatalogue() {
  localStorage.removeItem(KEYS.products);
  window.dispatchEvent(new CustomEvent("store:change", { detail: { key: KEYS.products } }));
}

// ---------- formatting ----------

function round(n) {
  return Math.round(n * 100) / 100;
}

const money = new Intl.NumberFormat("en-MY", { style: "currency", currency: BUSINESS.currency });
export const formatPrice = (n) => money.format(n);

const dateFmt = new Intl.DateTimeFormat("en-MY", { dateStyle: "medium", timeStyle: "short" });
export const formatDate = (iso) => dateFmt.format(new Date(iso));
