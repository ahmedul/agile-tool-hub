"use server";

import { sealReference } from "@/lib/checkout-reference";

export async function checkoutReference(clientId: string, sessionId?: string) {
  const secret = process.env.STRIPE_ANALYTICS_REFERENCE_SECRET;
  if (process.env.NEXT_PUBLIC_PACK_ANALYTICS !== "true" || !secret || secret.length < 32) return null;
  return sealReference({ clientId, sessionId }, secret);
}
