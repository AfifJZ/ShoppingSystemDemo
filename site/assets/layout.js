// Shared header, footer, storage notice and small UI helpers.
import { api, BUSINESS, CATEGORIES, formatPrice } from "./api.js";
import { icon } from "./icons.js";

const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="4" fill="#161512"/><path d="M8 9h16v4h-6v12h-4V13H8z" fill="#f3f0e8"/><rect x="18" y="20" width="6" height="5" fill="#b4410c"/></svg>`;
const NOTICE_KEY = "th.storageNotice.v2";

/** "staff", "customer" or "guest". Each role only gets the navigation it needs. */
export function roleOf(session) {
  if (session?.role === "admin") return "staff";
  if (session?.role === "customer") return "customer";
  return "guest";
}

const NAV = {
  guest: [["index.html", "Home"], ["shop.html", "Shop"], ["about.html", "About"], ["account.html", "Sign in"]],
  customer: [["index.html", "Home"], ["shop.html", "Shop"], ["about.html", "About"], ["account.html", "My account"]],
  staff: [["admin.html", "Catalogue and orders"], ["shop.html", "Storefront"]],
};

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function currentPage() {
  const file = location.pathname.split("/").pop();
  return file === "" ? "index.html" : file;
}

/** Current session, fetched once per page load. Call refreshSession() after sign-in changes. */
let sessionPromise = null;
export function getSession() {
  sessionPromise ??= api.session().then((s) => ({ ...s, known: true })).catch(() => ({ signedIn: false, role: null, cartCount: 0, known: true }));
  return sessionPromise;
}
export function refreshSession() {
  sessionPromise = null;
  return getSession().then((s) => {
    renderHeader(s);
    return s;
  });
}

function renderHeader(session = { role: null, cartCount: 0 }) {
  const el = document.querySelector("[data-site-header]");
  if (!el) return;
  const here = currentPage();
  const role = roleOf(session);
  const links = NAV[role];
  const wasOpen = el.querySelector(".nav.open") !== null;
  const typing = document.activeElement?.id === "site-q" ? document.activeElement.value : null;
  el.className = "site-header";
  el.innerHTML = `
    <div class="announce-bar"><div class="wrap"><span>Free delivery on orders from RM150 in Peninsular Malaysia. Self collection is always free.</span><a href="refunds.html">Delivery and returns</a></div></div>
    <div class="wrap">
      <a class="brand" href="index.html">${LOGO}Tukang <span>Hardware</span></a>
      ${role === "staff" ? "" : searchForm()}
      <button class="btn-plain menu-btn" type="button" aria-expanded="${wasOpen}" aria-controls="site-nav">${icon("menu", 24)}<span class="visually-hidden">Menu</span></button>
      <nav class="nav${wasOpen ? " open" : ""}" id="site-nav" aria-label="Main">
        ${links.map(([href, label]) => `<a href="${href}"${href === here ? ' aria-current="page"' : ""}>${label}</a>`).join("")}
        ${role === "staff"
          ? `<button type="button" class="btn btn-secondary btn-small" data-sign-out>Sign out</button>`
          : `<a class="cart-link" href="cart.html"${here === "cart.html" ? ' aria-current="page"' : ""}>${icon("shopping-cart")}<span>Cart</span><span class="cart-count" data-cart-count></span></a>`}
      </nav>
    </div>
    ${role === "staff" ? "" : `<nav class="cat-bar" aria-label="Categories"><div class="wrap">${Object.entries(CATEGORIES)
      .map(([key, label]) => `<a href="shop.html?category=${key}"${here === "shop.html" && new URLSearchParams(location.search).get("category") === key ? ' aria-current="page"' : ""}>${label}</a>`)
      .join("")}</div></nav>`}`;
  document.body.classList.toggle("role-staff", role === "staff");
  if (session.known) document.body.classList.add("role-known");
  if (typing !== null && el.querySelector("#site-q")) {
    const q = el.querySelector("#site-q");
    q.value = typing;
    q.focus();
  }
  const btn = el.querySelector(".menu-btn");
  const nav = el.querySelector(".nav");
  btn.addEventListener("click", () => btn.setAttribute("aria-expanded", String(nav.classList.toggle("open"))));
  el.querySelector("[data-sign-out]")?.addEventListener("click", async () => {
    await api.logout().catch(() => {});
    location.href = "index.html";
  });
  updateCartCount(session.cartCount ?? 0);
  renderFooter(session);
}

function searchForm() {
  const q = currentPage() === "shop.html" ? new URLSearchParams(location.search).get("q") ?? "" : "";
  return `<form class="site-search" action="shop.html" method="get" role="search">
    <label class="visually-hidden" for="site-q">Search products</label>
    <input type="search" id="site-q" name="q" placeholder="Search tools and fixings" maxlength="80" value="${escapeHtml(q)}">
    <button type="submit" aria-label="Search">${icon("search", 20)}</button>
  </form>`;
}

function updateCartCount(n) {
  const el = document.querySelector("[data-cart-count]");
  if (!el) return;
  el.textContent = String(n);
  el.hidden = n === 0;
  el.closest("a").setAttribute("aria-label", n === 0 ? "Cart, empty" : `Cart, ${n} item${n === 1 ? "" : "s"}`);
}

function renderFooter(session = { role: null }) {
  const el = document.querySelector("[data-site-footer]");
  if (!el) return;
  const shopLinks =
    roleOf(session) === "staff"
      ? [["admin.html", "Catalogue and orders"], ["shop.html", "Storefront"], ["about.html", "About us"]]
      : [["shop.html", "All products"], ["cart.html", "Cart"], ["account.html", roleOf(session) === "customer" ? "My account and orders" : "Sign in or create an account"], ["about.html", "About us"]];
  el.className = "site-footer";
  el.innerHTML = `
    <div class="ruler" aria-hidden="true"></div>
    <div class="wrap footer-grid">
      <div>
        <h2>${BUSINESS.name}</h2>
        <p>${BUSINESS.status}</p>
        <address>
          No shop address, phone line or company registration.<br>
          Contact: <a href="${BUSINESS.contactUrl}" rel="noopener">open an issue on GitHub</a>
        </address>
      </div>
      <div>
        <h2>Shop</h2>
        <ul>
          ${shopLinks.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join("")}
        </ul>
      </div>
      <div>
        <h2>Policies</h2>
        <ul>
          <li><a href="terms.html">Terms and conditions</a></li>
          <li><a href="privacy.html">Privacy policy</a></li>
          <li><a href="refunds.html">Returns and refunds</a></li>
          <li><a href="cookies.html">Cookies and storage</a></li>
        </ul>
      </div>
    </div>
    <div class="wrap"><p class="footer-mark" aria-hidden="true">Tukang Hardware</p></div>
    <div class="wrap footer-base">
      <p>&copy; ${new Date().getFullYear()} ${BUSINESS.name}. Product photos are third-party images; see <a href="about.html#credits">credits</a>. Icons by Lucide (ISC licence). <a href="${BUSINESS.sourceUrl}" rel="noopener">Source code</a></p>
    </div>`;
}

function renderStorageNotice() {
  try {
    if (localStorage.getItem(NOTICE_KEY)) return;
  } catch {
    return;
  }
  const box = document.createElement("section");
  box.className = "cookie-notice";
  box.setAttribute("aria-label", "Cookie notice");
  box.innerHTML = `
    <p><strong>One essential cookie, no trackers.</strong> The site sets a single session cookie so your cart, account and orders work. They are deleted ${BUSINESS.workspaceHours} hours after your last visit. No analytics or advertising.</p>
    <div class="actions">
      <button type="button" class="btn btn-small" data-ok>OK</button>
      <a class="btn btn-light btn-small" href="cookies.html">Read the cookies policy</a>
    </div>`;
  box.querySelector("[data-ok]").addEventListener("click", () => {
    try {
      localStorage.setItem(NOTICE_KEY, "1");
    } catch {
      /* storage blocked: the notice simply shows again next time */
    }
    box.remove();
  });
  document.body.append(box);
}

export function productCard(p) {
  const stockNote =
    p.stock === 0 ? `<span class="stock stock-out">Out of stock</span>`
    : p.stock <= 5 ? `<span class="stock stock-low">Only ${p.stock} left</span>`
    : `<span class="stock stock-ok">In stock</span>`;
  return `
    <article class="card">
      <div class="card-img"><img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.imageAlt)}" loading="lazy" width="400" height="300"></div>
      <div class="card-body">
        <span class="card-meta">${escapeHtml(CATEGORIES[p.category] ?? "")}</span>
        <h3 class="card-title"><a href="product.html?id=${encodeURIComponent(p.id)}">${escapeHtml(p.name)}</a></h3>
        ${stockNote}
        <div class="card-foot">
          <span class="price">${formatPrice(p.price)}</span>
          <button type="button" class="btn btn-small card-add" data-add="${escapeHtml(p.id)}" ${p.stock === 0 ? "disabled" : ""}>Add<span class="visually-hidden"> ${escapeHtml(p.name)} to cart</span></button>
        </div>
      </div>
    </article>`;
}

/** Plain-language payment state for an order. */
export function paymentLabel(order) {
  if (order.payment !== "card") return "Cash on delivery";
  return { paid: "Card, paid", pending: "Card, waiting for confirmation", cancelled: "Card payment cancelled" }[order.paymentStatus] ?? "Card";
}

/** Checkout progress: "cart", "details" or "done". */
export function steps(current) {
  const order = ["cart", "details", "done"];
  const labels = { cart: "Cart", details: "Details", done: "Confirmation" };
  const at = order.indexOf(current);
  return `<ol class="steps" aria-label="Checkout progress">${order
    .map((s, i) => `<li${i === at ? ' aria-current="step"' : i < at ? ' class="done"' : ""}>${labels[s]}</li>`)
    .join("")}</ol>`;
}

let toastTimer;
export function toast(html) {
  document.querySelector(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.innerHTML = html;
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 4000);
}

/** Show an inline message in a status element (announced by screen readers). */
export function setStatus(el, message, ok = false) {
  el.textContent = message;
  el.classList.toggle("ok", ok && !!message);
  el.classList.toggle("err", !ok && !!message);
}

function fieldError(field, message) {
  const errId = `${field.id}-error`;
  let err = document.getElementById(errId);
  if (!message) {
    field.removeAttribute("aria-invalid");
    err?.remove();
    return;
  }
  field.setAttribute("aria-invalid", "true");
  if (!err) {
    err = document.createElement("span");
    err.id = errId;
    err.className = "field-error";
    (field.closest(".field, .check, fieldset") ?? field).append(err);
    const described = new Set((field.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean));
    described.add(errId);
    field.setAttribute("aria-describedby", [...described].join(" "));
  }
  err.textContent = message;
}

/** Marks invalid fields from native constraint validation; returns true when valid. */
export function validateForm(form) {
  let firstInvalid = null;
  form.querySelectorAll("input, select, textarea").forEach((field) => {
    if (!field.willValidate) return;
    if (field.checkValidity()) return fieldError(field, "");
    fieldError(field, field.dataset.error || field.validationMessage);
    firstInvalid ??= field;
  });
  firstInvalid?.focus();
  return !firstInvalid;
}

/** Shows a server error next to the field it names (by name attribute), or in the status element. */
export function showServerError(form, statusEl, err) {
  const field = err.field ? form.querySelector(`[name="${err.field}"]`) : null;
  if (field) {
    fieldError(field, err.message);
    field.focus();
    setStatus(statusEl, "Check the highlighted field.");
  } else {
    setStatus(statusEl, err.message);
  }
}

/** Cart and checkout are for shoppers. Shows a short message to staff instead; returns false for staff. */
export async function requireShopper(root) {
  if (roleOf(await getSession()) !== "staff") return true;
  root.innerHTML = `<div class="panel empty"><p>You are signed in as staff. Staff accounts do not use the cart or checkout.</p>
    <p><a class="btn btn-secondary" href="admin.html">Go to catalogue and orders</a></p></div>`;
  return false;
}

export async function requireAdmin() {
  const s = await getSession();
  if (s.role !== "admin") {
    location.replace("staff-login.html");
    return false;
  }
  return true;
}

window.addEventListener("cart:change", (e) => updateCartCount(e.detail.count));

// "Add" buttons on product cards, anywhere on the site.
document.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-add]");
  if (!btn || btn.getAttribute("aria-disabled") === "true") return;
  // aria-disabled (not disabled) keeps keyboard focus on the button while the request runs.
  btn.setAttribute("aria-disabled", "true");
  try {
    const { added } = await api.addToCart(btn.dataset.add, 1);
    toast(`Added ${Number(added)} to cart. <a href="cart.html">View cart</a>`);
  } catch (err) {
    toast(escapeHtml(err.message));
  } finally {
    btn.removeAttribute("aria-disabled");
  }
});

// Clear a field's error as soon as its value becomes valid.
document.addEventListener("input", (e) => {
  const field = e.target;
  if (field.getAttribute?.("aria-invalid") === "true" && field.checkValidity()) fieldError(field, "");
});

renderHeader();
renderStorageNotice();
getSession().then(renderHeader);
