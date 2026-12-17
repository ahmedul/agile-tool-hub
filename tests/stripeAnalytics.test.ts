import Stripe from "stripe";
import { createHash } from "node:crypto";
import { POST } from "@/app/api/stripe/webhook/route";
import { readReference, sealReference } from "@/lib/checkout-reference";

const secret = "whsec_fixture";
const referenceSecret = "synthetic-secret-for-local-unit-tests";
const now = Math.floor(Date.now() / 1000);
const attribution = { clientId: "12345.67890", sessionId: String(now) };
const payment = {
  id: "cs_private", created: now, mode: "payment", payment_status: "paid",
  payment_link: "plink_example", payment_intent: "pi_example", currency: "eur", amount_total: 1900,
  client_reference_id: sealReference(attribution, referenceSecret),
  customer_details: { email: "private@example.org" },
};
const refund = {
  id: "re_private", status: "succeeded", payment_intent: "pi_example", currency: "eur", amount: 1900,
};
const complete = "checkout.session.completed";
const delayed = "checkout.session.async_payment_succeeded";
const transaction = createHash("sha256").update("test:pi_example").digest("hex");

function signed(type: string, object: object, extra = {}, age = 0) {
  const payload = JSON.stringify({ type, created: now, livemode: false, data: { object }, ...extra });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret, timestamp: now - age });
  return new Request("https://example.org/api/stripe/webhook", {
    method: "POST", headers: { "stripe-signature": signature }, body: payload,
  });
}

type Row = { event_key: string; transaction_id: string; state: string };
const rows = new Map<string, Row>();
const collect = vi.fn<(body: string) => Promise<Response>>(async () => new Response(null, { status: 204 }));

// Exercise the real signature verifier and Supabase client, intercept both outgoing transports.
beforeEach(() => {
  rows.clear();
  collect.mockClear();
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
  vi.stubEnv("STRIPE_ANALYTICS_REFERENCE_SECRET", referenceSecret);
  vi.stubEnv("STRIPE_ANALYTICS_MODE", "test");
  vi.stubEnv("STRIPE_ANALYTICS_PRODUCTS", '{"plink_example":"jira_agile_starter_pack"}');
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example.org");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fixture");
  vi.stubEnv("GA4_API_SECRET", "fake-secret");
  vi.stubEnv("NEXT_PUBLIC_GA_ID", "G-EXAMPLE");
  vi.stubGlobal("fetch", vi.fn(async (input: string, init: RequestInit) => {
    const url = new URL(input);
    if (url.hostname === "www.google-analytics.com") {
      expect(url.pathname).toBe("/mp/collect");
      expect(url.searchParams.get("measurement_id")).toBe("G-EXAMPLE");
      expect(url.searchParams.get("api_secret")).toBe("fake-secret");
      return collect(String(init.body));
    }
    expect(url.pathname).toBe("/rest/v1/stripe_ga4_events");
    if (init.method === "POST") {
      expect(new Headers(init.headers).get("prefer")).toContain("resolution=ignore-duplicates");
      const row = JSON.parse(String(init.body));
      if (!rows.has(row.event_key)) rows.set(row.event_key, { ...row, state: "pending" });
      return new Response(null, { status: 201 });
    }
    const query = url.searchParams;
    if (init.method === "GET") {
      return Response.json([...rows.values()].filter(r => query.get("transaction_id") === "eq." + r.transaction_id));
    }
    expect(init.method).toBe("PATCH");
    const row = rows.get(query.get("event_key")!.slice(3))!;
    const { state } = JSON.parse(String(init.body));
    if (query.get("state") !== "eq." + row.state) return Response.json([]);
    row.state = state;
    return Response.json({ event_key: row.event_key });
  }));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("opaque Stripe references expire at checkout creation and reject changes", () => {
  const token = sealReference(attribution, referenceSecret, now * 1000)!;
  expect(token).toMatch(/^ath1_[a-zA-Z0-9_-]{1,195}$/);
  expect(readReference(token, referenceSecret, now)).toEqual(attribution);
  expect(readReference(token, referenceSecret, now + 1801)).toBeNull();
  expect(readReference(token, referenceSecret, now - 61)).toBeNull();
  expect(readReference(token, "wrong", now)).toBeNull();
  expect(readReference(token.slice(0, 10) + (token[10] === "A" ? "B" : "A") + token.slice(11), referenceSecret, now)).toBeNull();
  expect(sealReference({ clientId: "private@example.org" }, referenceSecret)).toBeNull();
});

test("missing, stale and altered signatures cannot reach storage", async () => {
  const url = "https://example.org/api/stripe/webhook";
  const { headers } = signed(complete, payment);
  for (const request of [new Request(url), signed(complete, payment, {}, 600),
    new Request(url, { method: "POST", headers, body: "{}" })]) {
    expect((await POST(request)).status).toBe(400);
  }
  expect(fetch).not.toHaveBeenCalled();
});

test("missing configuration returns a retryable failure", async () => {
  vi.stubEnv("GA4_API_SECRET", "");
  expect((await POST(signed(complete, payment))).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

test("only attributed, paid, single-payment sessions on approved links in the right mode qualify", async () => {
  for (const changes of [{ payment_status: "unpaid" }, { currency: "usd" }, { mode: "subscription" },
    { amount_total: 0 }, { payment_intent: null }, { payment_link: "plink_other" },
    { client_reference_id: null }, { client_reference_id: "ath1_invalid" }]) {
    expect((await POST(signed(complete, { ...payment, ...changes }))).status).toBe(204);
  }
  await POST(signed(complete, payment, { livemode: true }));
  await POST(signed(complete, payment, { account: "acct_other" }));
  await POST(signed(complete, payment, { created: now - 73 * 3600 }));
  await POST(signed("charge.refunded", refund));
  expect(fetch).not.toHaveBeenCalled();
});

test("paid checkout and delayed success share one purchase with no raw Stripe identifiers", async () => {
  expect((await POST(signed(complete, payment))).status).toBe(204);
  await POST(signed(delayed, payment, { id: "evt_other" }));
  expect(collect).toHaveBeenCalledTimes(1);
  const body = collect.mock.calls[0][0];
  expect(JSON.parse(body)).toMatchObject({
    client_id: attribution.clientId, timestamp_micros: now * 1000000,
    events: [{ name: "purchase", params: {
      transaction_id: transaction, currency: "EUR", value: 19, session_id: now,
      items: [{ item_id: "jira_agile_starter_pack", price: 19, quantity: 1 }],
    } }],
  });
  expect(body + JSON.stringify([...rows.values()])).not.toMatch(/private|pi_example|plink_|ath1_/);
});

test("delayed settlement uses the original checkout date and releases an earlier refund", async () => {
  await POST(signed("refund.created", refund));
  expect(collect).not.toHaveBeenCalled();
  const created = now - 4 * 86400;
  const reference = sealReference(attribution, referenceSecret, created * 1000);
  await POST(signed(delayed, { ...payment, created, client_reference_id: reference }));
  await POST(signed("refund.updated", refund));
  const events = collect.mock.calls.map(([body]) => JSON.parse(body).events[0]);
  expect(events.map(e => e.name)).toEqual(["purchase", "refund"]);
  expect(events[1].params).toMatchObject({ transaction_id: transaction, value: 19, items: [{ quantity: 1 }] });
  expect(events[1].params.session_id).toBeUndefined();
});

test("separate partial refunds count once each, only when successful", async () => {
  await POST(signed(complete, payment));
  await POST(signed("refund.created", { ...refund, status: "pending" }));
  await POST(signed("refund.updated", { ...refund, status: "failed" }));
  await POST(signed("refund.created", { ...refund, payment_intent: "pi_unrelated" }));
  expect(collect).toHaveBeenCalledTimes(1);
  for (const id of ["re_one", "re_two", "re_one"]) {
    await POST(signed("refund.updated", { ...refund, amount: 325, id }));
  }
  expect(collect).toHaveBeenCalledTimes(3);
  const params = JSON.parse(collect.mock.calls[1][0]).events[0].params;
  expect(params.value).toBe(3.25);
  expect(params.items).toBeUndefined();
});

test("concurrent deliveries compete for the same claim", async () => {
  await Promise.all([POST(signed(complete, payment)), POST(signed(delayed, payment))]);
  expect(collect).toHaveBeenCalledTimes(1);
  expect((await POST(signed(complete, payment))).status).toBe(204);
  expect(collect).toHaveBeenCalledTimes(1);
});

test("an ambiguous GA4 failure goes to review without re-sending on retry", async () => {
  collect.mockRejectedValueOnce(new Error("network timeout"));
  for (let i = 0; i < 2; i++) expect((await POST(signed(complete, payment))).status).toBe(503);
  expect(collect).toHaveBeenCalledTimes(1);
  expect([...rows.values()][0].state).toBe("review");
});

test("live reporting excludes sandbox events and uses the configured product and actual amount", async () => {
  vi.stubEnv("STRIPE_ANALYTICS_MODE", "live");
  vi.stubEnv("STRIPE_ANALYTICS_PRODUCTS", '{"plink_second":"other_pack"}');
  const order = { ...payment, payment_link: { id: "plink_second" }, amount_total: 1250 };
  await POST(signed(complete, order));
  expect(collect).not.toHaveBeenCalled();
  expect((await POST(signed(complete, order, { livemode: true }))).status).toBe(204);
  const params = JSON.parse(collect.mock.calls[0][0]).events[0].params;
  expect(params.debug_mode).toBeUndefined();
  expect(params.transaction_id).not.toBe(transaction);
  expect(params.items).toEqual([{ item_id: "other_pack", quantity: 1, price: 12.5 }]);
});

test("a failed database write can be retried before any GA4 request", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ message: "write failed" }, { status: 400 }));
  expect((await POST(signed(complete, payment))).status).toBe(503);
  expect(collect).not.toHaveBeenCalled();
  expect((await POST(signed(complete, payment))).status).toBe(204);
  expect(collect).toHaveBeenCalledTimes(1);
});
