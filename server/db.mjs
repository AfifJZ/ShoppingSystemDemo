// SQLite storage using Node's built-in node:sqlite. Every row belongs to a
// workspace, which is tied to one browser by the session cookie, so
// visitors never see each other's accounts, carts or orders.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { SEED_PRODUCTS } from "./seed.mjs";

const SCHEMA = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id TEXT,
  role TEXT,
  name TEXT,
  email TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (workspace_id, email)
);
CREATE TABLE IF NOT EXISTS products (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price_sen INTEGER NOT NULL,
  stock INTEGER NOT NULL,
  image TEXT NOT NULL,
  image_alt TEXT NOT NULL,
  description TEXT NOT NULL,
  specs TEXT NOT NULL DEFAULT '{}',
  position INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, id)
);
CREATE TABLE IF NOT EXISTS cart_items (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  qty INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, product_id)
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id TEXT,
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL,
  delivery TEXT NOT NULL,
  payment TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  note TEXT NOT NULL,
  subtotal_sen INTEGER NOT NULL,
  delivery_sen INTEGER NOT NULL,
  total_sen INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS order_lines (
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  name TEXT NOT NULL,
  price_sen INTEGER NOT NULL,
  qty INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_ws ON sessions(workspace_id);
CREATE INDEX IF NOT EXISTS orders_ws ON orders(workspace_id, created_at);
CREATE INDEX IF NOT EXISTS lines_order ON order_lines(order_id);
`;

export function openDb(file = ":memory:") {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  if (file !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

/** Adds columns introduced after the first release to existing databases. */
function migrate(db) {
  const cols = new Set(db.prepare("PRAGMA table_info(orders)").all().map((c) => c.name));
  if (!cols.has("payment_status")) db.exec("ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'due'");
  if (!cols.has("stripe_session_id")) db.exec("ALTER TABLE orders ADD COLUMN stripe_session_id TEXT");
  if (!cols.has("paid_at")) db.exec("ALTER TABLE orders ADD COLUMN paid_at INTEGER");
}

/** Runs fn inside one write transaction; rolls back if it throws. */
export function transaction(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function seedProducts(db, workspaceId) {
  const insert = db.prepare(
    `INSERT INTO products (workspace_id, id, sku, name, category, price_sen, stock, image, image_alt, description, specs, position)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  SEED_PRODUCTS.forEach((p, i) =>
    insert.run(workspaceId, p.id, p.sku, p.name, p.category, p.priceSen, p.stock, p.image, p.imageAlt, p.description, JSON.stringify(p.specs), i),
  );
}

/** Deletes workspaces (and, by cascade, everything in them) idle since `before`. */
export function purgeIdleWorkspaces(db, before) {
  return Number(db.prepare("DELETE FROM workspaces WHERE last_seen < ?").run(before).changes);
}
