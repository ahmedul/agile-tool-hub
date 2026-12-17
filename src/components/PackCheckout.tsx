"use client";

import { startTransition, useEffect, useState } from "react";
import { checkoutReference } from "@/app/packs/jira-agile-starter-pack/reference";
import { trackEvent } from "@/lib/analytics";

export default function PackCheckout({ url, enabled }: { url: string; enabled: boolean }) {
  const [optedIn, setOptedIn] = useState(false);
  const [target, setTarget] = useState(url);
  const measurement = process.env.NEXT_PUBLIC_GA_ID;

  useEffect(() => {
    if (!optedIn || !enabled || !measurement) return;
    const gtag = (window as { gtag?: (...args: unknown[]) => void }).gtag;
    if (!gtag || navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
    if (!URL.canParse(url)) return;
    const link = new URL(url);
    if (link.origin !== "https://buy.stripe.com" || link.searchParams.has("client_reference_id")) return;
    let active = true;
    let sessionId: string | undefined;
    gtag("get", measurement, "session_id", (value: unknown) => {
      if (value) sessionId = String(value);
    });
    gtag("get", measurement, "client_id", (value: unknown) => {
      if (!active || typeof value !== "string") return;
      startTransition(async () => {
        try {
          const reference = await checkoutReference(value, sessionId);
          if (!active || !reference) return;
          link.searchParams.set("client_reference_id", reference);
          setTarget(link.href);
        } catch {
          // Payment must stay available without measurement.
        }
      });
    });
    return () => { active = false; };
  }, [enabled, measurement, optedIn, url]);

  return <>
    {enabled && measurement && (
      <label className="mt-4 flex items-start gap-2 text-sm leading-5 text-slate-700">
        <input type="checkbox" className="mt-1" checked={optedIn} onChange={event => {
          setTarget(url);
          setOptedIn(event.target.checked);
        }} />
        Share my purchase and refund activity with Google Analytics to help improve this site (optional).
      </label>
    )}
    <a href={optedIn ? target : url}
      onClick={() => trackEvent("checkout_start", {
        label: "starter_pack_checkout", href: url, product: "jira_agile_starter_pack", price: 19, currency: "EUR",
      })}
      className="mt-6 block rounded-lg bg-blue-700 px-5 py-3 text-center font-semibold text-white hover:bg-blue-800">
      Get the pack for €19
    </a>
  </>;
}
