import { pathToFileURL } from "node:url";

const paymentEvents = ["checkout.session.completed", "checkout.session.async_payment_succeeded"];

function timestamp(input) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(Z|[+-]\d\d:\d\d)$/.test(input)) {
    throw new Error("Provide ISO start and exclusive end times with UTC offsets.");
  }
  const time = Date.parse(input) / 1000;
  if (!Number.isInteger(time)) throw new Error("Invalid reporting timestamp.");
  return time;
}

// Use the time Stripe reported payment, including payments settled after Checkout.
export async function reviewStarterPack({ start, end, key, linkId, checkoutUrl, now = Date.now() }) {
  const from = timestamp(start);
  const until = timestamp(end);
  if (from >= until || until > now / 1000 || from <= now / 1000 - 30 * 86400) {
    throw new Error("Choose a completed period within Stripe's 30-day event history.");
  }
  if (!key?.startsWith("rk_live_") || !/^plink_[a-zA-Z0-9]+$/.test(linkId) || !checkoutUrl) {
    throw new Error("Set STRIPE_REVIEW_KEY (restricted live read access), STRIPE_PACK_LINK_ID and NEXT_PUBLIC_STARTER_PACK_CHECKOUT_URL.");
  }

  async function get(path) {
    const response = await fetch("https://api.stripe.com/v1/" + path, {
      headers: { Authorization: "Bearer " + key },
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("Stripe read failed with HTTP " + response.status);
    return response.json();
  }

  const link = await get("payment_links/" + linkId);
  if (!link.livemode || link.id !== linkId || link.url !== checkoutUrl) {
    throw new Error("Payment Link does not match the live offer.");
  }
  const query = new URLSearchParams({
    "created[gte]": String(from),
    "created[lt]": String(until),
    limit: "100",
  });
  for (const type of paymentEvents) query.append("types[]", type);

  const paid = new Map();
  do {
    const page = await get("events?" + query);
    if (!Array.isArray(page.data) || typeof page.has_more !== "boolean") {
      throw new Error("Incomplete Stripe event list.");
    }
    for (const event of page.data) {
      const session = event.data.object;
      if (!paymentEvents.includes(event.type) || !event.livemode || !session.livemode ||
          session.payment_link !== linkId || session.mode !== "payment" || session.payment_status !== "paid") continue;
      if (!session.id || session.currency !== "eur" || !Number.isSafeInteger(session.amount_total) || session.amount_total <= 0) {
        throw new Error("Unexpected paid session. Reconcile amounts and currencies in Stripe.");
      }
      paid.set(session.id, session.amount_total);
    }
    if (!page.has_more) break;
    const cursor = page.data.at(-1)?.id;
    if (!cursor || cursor === query.get("starting_after")) throw new Error("Incomplete Stripe pagination.");
    query.set("starting_after", cursor);
  } while (true);

  return {
    start, endExclusive: end, linkActive: link.active,
    confirmation: link.after_completion?.type,
    verifiedPurchases: paid.size,
    grossEur: [...paid.values()].reduce((sum, cents) => sum + cents, 0) / 100,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(await reviewStarterPack({
      start: process.argv[2], end: process.argv[3],
      key: process.env.STRIPE_REVIEW_KEY, linkId: process.env.STRIPE_PACK_LINK_ID,
      checkoutUrl: process.env.NEXT_PUBLIC_STARTER_PACK_CHECKOUT_URL,
    }), null, 2));
  } catch (error) {
    console.error("Purchases and revenue unknown.", error.message);
    process.exitCode = 1;
  }
}
