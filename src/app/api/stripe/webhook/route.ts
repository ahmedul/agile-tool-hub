import Stripe from "stripe";
import { z } from "zod";
import { reportStripeEvent } from "@/lib/stripe-analytics";
import { analyticsStore } from "@/lib/stripe-analytics-store";

export const runtime = "nodejs";

const productMap = z.record(z.string().regex(/^plink_[A-Za-z0-9]+$/), z.string().regex(/^[a-z0-9_-]{1,80}$/));

function reply(status: number, message: string | null = null) {
  return new Response(message, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return reply(503, "Webhook unavailable");
  const signature = request.headers.get("stripe-signature");
  if (!signature) return reply(400, "Missing signature");

  if (Number(request.headers.get("content-length")) > 512 * 1024) return reply(413, "Payload too large");

  let event: Stripe.Event;
  try {
    event = Stripe.webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return reply(400, "Invalid webhook");
  }

  try {
    const mode = process.env.STRIPE_ANALYTICS_MODE;
    const referenceSecret = process.env.STRIPE_ANALYTICS_REFERENCE_SECRET;
    const apiSecret = process.env.GA4_API_SECRET;
    const measurementId = process.env.NEXT_PUBLIC_GA_ID;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const products = productMap.parse(JSON.parse(process.env.STRIPE_ANALYTICS_PRODUCTS || "{}"));
    if ((mode !== "test" && mode !== "live") || !referenceSecret || referenceSecret.length < 32 ||
        !measurementId || !apiSecret || !url || !key || !Object.keys(products).length) {
      return reply(503, "Webhook configuration incomplete");
    }
    await reportStripeEvent(event, {
      products, live: mode === "live", referenceSecret, measurementId, apiSecret,
    }, analyticsStore(url, key));
    return reply(204);
  } catch {
    // Stripe payloads and upstream errors can contain customer data and credentials.
    return reply(503, "Check webhook configuration and delivery state");
  }
}
