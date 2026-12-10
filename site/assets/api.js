// Browser client for the shop API. All shop data lives on the server, in a
// workspace tied to this browser by an HttpOnly session cookie.
export { BUSINESS, CATEGORIES, PHOTOS, ORDER_STATUSES } from "./config.js";
import { BUSINESS } from "./config.js";

export class ApiError extends Error {
  constructor(message, status, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0);
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status}).`, res.status, data.field);
  return data;
}

function notifyCart(cart) {
  if (cart) window.dispatchEvent(new CustomEvent("cart:change", { detail: { count: cart.count } }));
  return cart;
}

const enc = encodeURIComponent;

export const api = {
  session: () => request("GET", "/api/session"),

  products: (params = {}) => request("GET", `/api/products?${new URLSearchParams(params)}`).then((d) => d.products),
  product: (id) => request("GET", `/api/products/${enc(id)}`).then((d) => d.product),
  createProduct: (p) => request("POST", "/api/products", p).then((d) => d.product),
  updateProduct: (id, p) => request("PUT", `/api/products/${enc(id)}`, p).then((d) => d.product),
  deleteProduct: (id) => request("DELETE", `/api/products/${enc(id)}`),
  resetCatalogue: () => request("POST", "/api/admin/reset-catalogue", {}).then((d) => d.products),

  cart: (delivery = "door") => request("GET", `/api/cart?delivery=${delivery === "collect" ? "collect" : "door"}`),
  addToCart: (productId, qty) =>
    request("POST", "/api/cart/items", { productId, qty }).then((d) => {
      notifyCart(d.cart);
      return d;
    }),
  setCartQty: (id, qty) => request("PUT", `/api/cart/items/${enc(id)}`, { qty }).then((d) => notifyCart(d.cart)),
  removeFromCart: (id) => request("DELETE", `/api/cart/items/${enc(id)}`).then((d) => notifyCart(d.cart)),

  /** Returns { order } for cash on delivery, or { order, checkoutUrl } for a card payment on Stripe. */
  placeOrder: (data) =>
    request("POST", "/api/orders", data).then((d) => {
      notifyCart({ count: 0 });
      return d;
    }),
  cancelPayment: (id) => request("POST", `/api/orders/${enc(id)}/cancel-payment`, {}).then((d) => {
    notifyCart(d.cart);
    return d;
  }),
  orders: (all = false) => request("GET", all ? "/api/orders?scope=all" : "/api/orders").then((d) => d.orders),
  order: (id) => request("GET", `/api/orders/${enc(id)}`).then((d) => d.order),
  setOrderStatus: (id, status) => request("PATCH", `/api/orders/${enc(id)}`, { status }).then((d) => d.order),

  register: (data) => request("POST", "/api/auth/register", data),
  login: (email, password) => request("POST", "/api/auth/login", { email, password }),
  staffLogin: (email, password) => request("POST", "/api/auth/staff", { email, password }),
  sampleCustomer: () => request("POST", "/api/auth/sample-customer", {}),
  logout: () => request("POST", "/api/auth/logout", {}),
  deleteAllData: () => request("DELETE", "/api/me"),
};

const money = new Intl.NumberFormat("en-MY", { style: "currency", currency: BUSINESS.currency });
export const formatPrice = (n) => money.format(n);

const dateFmt = new Intl.DateTimeFormat("en-MY", { dateStyle: "medium", timeStyle: "short" });
export const formatDate = (iso) => dateFmt.format(new Date(iso));
