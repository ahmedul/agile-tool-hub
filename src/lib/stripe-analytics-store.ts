import { createClient } from "@supabase/supabase-js";
import type { AnalyticsStore } from "./stripe-analytics";

export function analyticsStore(url: string, serviceRole: string): AnalyticsStore {
  const db = createClient(url, serviceRole, { auth: { persistSession: false, autoRefreshToken: false } });
  const events = () => db.from("stripe_ga4_events");
  return {
    async record(entry) {
      await events().upsert(entry, { onConflict: "event_key", ignoreDuplicates: true }).throwOnError();
    },
    async list(transaction) {
      const { data } = await events().select("*").eq("transaction_id", transaction)
        .order("occurred_at").throwOnError();
      return data;
    },
    async claim(key) {
      const { data } = await events().update({ state: "sending" }).eq("event_key", key)
        .eq("state", "pending").select("event_key").maybeSingle().throwOnError();
      return !!data;
    },
    async finish(key, state) {
      await events().update({ state }).eq("event_key", key).eq("state", "sending")
        .select("event_key").single().throwOnError();
    },
  };
}
