// Shared header, footer, storage notice and small UI helpers.
import { BUSINESS, CATEGORIES, cartCount, formatPrice, getSession, signOut, storageNoticeSeen, markStorageNoticeSeen } from "./store.js";

const ICONS = {
  logo: `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="5" fill="#1c1b19"/><path d="M8 9h16v4h-6v12h-4V13H8z" fill="#f6f4ef"/><rect x="18" y="20" width="6" height="5" fill="#b4410c"/></svg>`,
  cart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.2a1.5 1.5 0 0 0 1.5 1.2h8.7a1.5 1.5 0 0 0 1.5-1.1L21 8H6"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>`,
};

const NAV = [
  ["index.html", "Home"],
  ["shop.html", "Shop"],
  ["about.html", "About"],
  ["account.html", "Account"],
];

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function currentPage() {
  const file = location.pathname.split("/").pop();
  return file === "" ? "index.html" : file;
}

function renderHeader() {
  const el = document.querySelector("[data-site-header]");
  if (!el) return;
  const here = currentPage();
  const session = getSession();
  const links = [...NAV];
  if (session?.role === "admin") links.push(["admin.html", "Admin"]);
  el.className = "site-header";
  el.innerHTML = `
    <div class="demo-bar"><div class="wrap">Portfolio demo. Nothing here is for sale and no payment is taken. <a href="about.html#demo">How the demo works</a></div></div>
    <div class="wrap">
      <a class="brand" href="index.html">${ICONS.logo}<span>${BUSINESS.name}</span></a>
      <button class="btn-plain menu-btn" type="button" aria-expanded="false" aria-controls="site-nav">${ICONS.menu}<span class="visually-hidden">Menu</span></button>
      <nav class="nav" id="site-nav" aria-label="Main">
        ${links
          .map(([href, label]) => `<a href="${href}"${href === here ? ' aria-current="page"' : ""}>${label}</a>`)
          .join("")}
        <a class="cart-link" href="cart.html"${here === "cart.html" ? ' aria-current="page"' : ""}>${ICONS.cart}<span>Cart</span><span class="cart-count" data-cart-count></span></a>
      </nav>
    </div>`;
  const btn = el.querySelector(".menu-btn");
  const nav = el.querySelector(".nav");
  btn.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    btn.setAttribute("aria-expanded", String(open));
  });
  updateCartCount();
}

function updateCartCount() {
  const el = document.querySelector("[data-cart-count]");
  if (!el) return;
  const n = cartCount();
  el.textContent = String(n);
  el.hidden = n === 0;
  el.closest("a").setAttribute("aria-label", n === 0 ? "Cart, empty" : `Cart, ${n} item${n === 1 ? "" : "s"}`);
}

function renderFooter() {
  const el = document.querySelector("[data-site-footer]");
  if (!el) return;
  const year = new Date().getFullYear();
  el.className = "site-footer";
  el.innerHTML = `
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
          <li><a href="shop.html">All products</a></li>
          <li><a href="cart.html">Cart</a></li>
          <li><a href="account.html">Account and orders</a></li>
          <li><a href="about.html">About this demo</a></li>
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
    <div class="wrap footer-base">
      <p>&copy; ${year} ${BUSINESS.name} demo. Product photos are third-party images; see <a href="about.html#credits">credits</a>. <a href="${BUSINESS.sourceUrl}" rel="noopener">Source code</a></p>
    </div>`;
}

function renderStorageNotice() {
  if (storageNoticeSeen()) return;
  const box = document.createElement("section");
  box.className = "cookie-notice";
  box.setAttribute("aria-label", "Storage notice");
  box.innerHTML = `
    <p><strong>This site sets no cookies and runs no trackers.</strong> It keeps your cart, demo account and demo orders in this browser's local storage so the shop works. Nothing is sent to a server.</p>
    <div class="actions">
      <button type="button" class="btn btn-small" data-ok>OK</button>
      <a class="btn btn-secondary btn-small" href="cookies.html">Read the cookies policy</a>
    </div>`;
  box.querySelector("[data-ok]").addEventListener("click", () => {
    markStorageNoticeSeen();
    box.remove();
  });
  document.body.append(box);
}

export function productCard(p) {
  const stockNote = p.stock === 0 ? `<span class="stock-low">Out of stock</span>` : p.stock <= 5 ? `<span class="stock-low">Only ${p.stock} left</span>` : "";
  return `
    <article class="card">
      <div class="card-img"><img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.imageAlt)}" loading="lazy" width="400" height="300"></div>
      <div class="card-body">
        <h3 class="card-title"><a href="product.html?id=${encodeURIComponent(p.id)}">${escapeHtml(p.name)}</a></h3>
        <span class="card-meta">${escapeHtml(CATEGORIES[p.category] ?? "")}</span>
        <span class="price">${formatPrice(p.price)}</span>
        ${stockNote}
      </div>
    </article>`;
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

/** Marks invalid fields from native constraint validation; returns true when valid. */
export function validateForm(form) {
  let firstInvalid = null;
  form.querySelectorAll("input, select, textarea").forEach((field) => {
    if (!field.willValidate) return;
    const errId = `${field.id}-error`;
    let err = document.getElementById(errId);
    if (field.checkValidity()) {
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
    err.textContent = field.dataset.error || field.validationMessage;
    firstInvalid ??= field;
  });
  firstInvalid?.focus();
  return !firstInvalid;
}

export function requireAdmin() {
  if (getSession()?.role !== "admin") {
    location.replace("account.html?next=admin.html");
    return false;
  }
  return true;
}

export function signOutAndGo(href = "index.html") {
  signOut();
  location.href = href;
}

window.addEventListener("store:change", (e) => {
  if (e.detail.key === "th.session.v1" || e.detail.key === "*") renderHeader();
  else updateCartCount();
});
window.addEventListener("storage", () => {
  updateCartCount();
});

renderHeader();
renderFooter();
renderStorageNotice();
