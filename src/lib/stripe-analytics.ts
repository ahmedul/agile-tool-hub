import { createHash } from "node:crypto";
import type Stripe from "stripe";
import { readReference } from "./checkout-reference";

export type AnalyticsConfig = {
  live: boolean;
  products: Record<string, string>;
  referenceSecret: string;
  measurementId: string;
  apiSecret: string;
};

type Entry = {
  event_key: string;
  kind: "purchase" | "refund";
  transaction_id: string;
  cents: number;
  occurred_at: number;
  client_id?: string;
  session_id?: string;
  product?: string;
};

type State = "pending" | "sending" | "sent" | "review";
export interface AnalyticsStore {
  record(entry: Entry): Promise<void>;
  list(transaction: string): Promise<(Entry & { state: State })[]>;
  claim(key: string): Promise<boolean>;
  finish(key: string, state: "sent" | "review"): Promise<void>;
}

function id(value: string | { id: string } | null) {
  return typeof value === "string" ? value : value?.id;
}

function paymentEvent(event: Stripe.Event, config: AnalyticsConfig): Entry | null {
  if (event.account || event.livemode !== config.live) return null;
  const hash = (value: string) => createHash("sha256")
    .update((event.livemode ? "live:" : "test:") + value).digest("hex");

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      const link = id(session.payment_link);
      const intent = id(session.payment_intent);
      const cents = session.amount_total;
      if (session.mode !== "payment" || session.payment_status !== "paid" ||
          session.currency !== "eur" || !cents || !Number.isSafeInteger(cents) || cents < 0 ||
          !link || !Object.hasOwn(config.products, link) || !intent) return null;
      const attribution = readReference(session.client_reference_id, config.referenceSecret, session.created);
      if (!attribution) return null;
      const transaction = hash(intent);
      return {
        event_key: "purchase_" + transaction, kind: "purchase", transaction_id: transaction,
        cents, occurred_at: event.created, product: config.products[link],
        client_id: attribution.clientId, session_id: attribution.sessionId && event.created - Number(attribution.sessionId) < 86400
          ? attribution.sessionId : undefined,
      };
    }
    case "refund.created":
    case "refund.updated": {
      const refund = event.data.object;
      const intent = id(refund.payment_intent);
      if (refund.status !== "succeeded" || !intent || !refund.id || refund.currency !== "eur" ||
          !Number.isSafeInteger(refund.amount) || refund.amount <= 0) return null;
      return {
        event_key: "refund_" + hash(refund.id), kind: "refund", transaction_id: hash(intent),
        cents: refund.amount, occurred_at: event.created,
      };
    }
    default:
      return null;
  }
}

async function send(entry: Entry, purchase: Entry, config: AnalyticsConfig) {
  const url = new URL("https://www.google-analytics.com/mp/collect");
  url.searchParams.set("measurement_id", config.measurementId);
  url.searchParams.set("api_secret", config.apiSecret);
  const value = entry.cents / 100;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(4000),
    body: JSON.stringify({
      client_id: purchase.client_id,
      timestamp_micros: entry.occurred_at * 1000000,
      consent: { ad_user_data: "DENIED", ad_personalization: "DENIED" },
      events: [{
        name: entry.kind,
        params: {
          transaction_id: purchase.transaction_id, currency: "EUR", value,
          ...(entry.kind === "purchase" && purchase.session_id && {
            session_id: Number(purchase.session_id),
          }),
          // A partial monetary refund does not return a whole unit.
          ...(entry.cents === purchase.cents && {
            items: [{ item_id: purchase.product, price: value, quantity: 1 }],
          }),
          ...(!config.live && { debug_mode: 1 }),
        },
      }],
    }),
  });
  if (!response.ok) throw new Error("Analytics collection failed");
}

export async function reportStripeEvent(event: Stripe.Event, config: AnalyticsConfig, store: AnalyticsStore) {
  const entry = paymentEvent(event, config);
  if (!entry || entry.occurred_at * 1000 < Date.now() - 72 * 3600000) return;
  await store.record(entry);
  const rows = await store.list(entry.transaction_id);
  const purchase = rows.find(row => row.kind === "purchase");
  // Refunds may arrive first. Only the matching opted-in purchase can release them.
  if (!purchase) return;
  for (const row of [purchase, ...rows.filter(row => row.kind === "refund")]) {
    if (row.state === "sent") continue;
    if (row.state !== "pending" || !(await store.claim(row.event_key))) {
      // A concurrent sender must finish first. Stripe can retry this delivery.
      throw new Error("Delivery in progress or requires review");
    }
    try {
      if (row.occurred_at * 1000 < Date.now() - 72 * 3600000 || row.cents > purchase.cents) {
        throw new Error("Check event amount and timestamp");
      }
      await send(row, purchase, config);
    } catch {
      // The receiver might already have accepted the request. Never blindly replay a refund.
      await store.finish(row.event_key, "review");
      throw new Error("Check GA4 delivery");
    }
    await store.finish(row.event_key, "sent");
  }
}
