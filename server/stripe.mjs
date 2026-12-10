// Minimal Stripe client for hosted Checkout, using fetch and the REST API.
// Only test-mode secret keys (sk_test_...) are accepted: this shop never takes real money.

const API = "https://api.stripe.com/v1";

/** Flattens nested params into Stripe's form encoding: a[b][0][c]=v. */
function encode(params, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    const name = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") encode(v, name, out);
    else out.append(name, String(v));
  }
  return out;
}

export class StripeError extends Error {}

export function createStripe(secretKey, fetchImpl = fetch) {
  if (!/^sk_test_[A-Za-z0-9]+$/.test(secretKey ?? "")) {
    throw new StripeError("Only Stripe test-mode secret keys (sk_test_...) are accepted.");
  }
  async function call(method, path, params) {
    const res = await fetchImpl(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${secretKey}`,
        ...(params && { "Content-Type": "application/x-www-form-urlencoded" }),
      },
      body: params ? encode(params).toString() : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new StripeError(data?.error?.message || `Stripe request failed (${res.status}).`);
    return data;
  }
  return {
    testMode: true,
    createCheckoutSession: (params) => call("POST", "/checkout/sessions", params),
    retrieveCheckoutSession: (id) => call("GET", `/checkout/sessions/${encodeURIComponent(id)}`),
    expireCheckoutSession: (id) => call("POST", `/checkout/sessions/${encodeURIComponent(id)}/expire`, {}),
  };
}
