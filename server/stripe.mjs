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

/** definite: true when Stripe answered with an error (so nothing was created); false for timeouts and network errors. */
export class StripeError extends Error {
  constructor(message, definite = false) {
    super(message);
    this.definite = definite;
  }
}

export function createStripe(secretKey, fetchImpl = fetch) {
  if (!/^sk_test_[A-Za-z0-9]+$/.test(secretKey ?? "")) {
    throw new StripeError("Only Stripe test-mode secret keys (sk_test_...) are accepted.");
  }
  async function call(method, path, params, { idempotencyKey } = {}) {
    let res;
    try {
      res = await fetchImpl(`${API}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${secretKey}`,
          ...(params && { "Content-Type": "application/x-www-form-urlencoded" }),
          ...(idempotencyKey && { "Idempotency-Key": idempotencyKey }),
        },
        body: params ? encode(params).toString() : undefined,
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      throw new StripeError(`Stripe did not respond: ${err.message}`, false);
    }
    const data = await res.json().catch(() => ({}));
    // 5xx and 429 may still have done the work, so only 4xx (other than 429) counts as a definite failure.
    if (!res.ok) throw new StripeError(data?.error?.message || `Stripe request failed (${res.status}).`, res.status >= 400 && res.status < 500 && res.status !== 429);
    return data;
  }
  return {
    testMode: true,
    createCheckoutSession: (params, options) => call("POST", "/checkout/sessions", params, options),
    retrieveCheckoutSession: (id) => call("GET", `/checkout/sessions/${encodeURIComponent(id)}`),
    expireCheckoutSession: (id) => call("POST", `/checkout/sessions/${encodeURIComponent(id)}/expire`, {}),
  };
}
