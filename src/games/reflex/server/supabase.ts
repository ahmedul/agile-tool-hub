import { createClient } from "@supabase/supabase-js";
import type { ReflexStore, StoredResult } from "./store";

type ResultRow = {
  session_id: string;
  player: string;
  country: string;
  rounds: number[];
  median_ms: number;
  device: StoredResult["device"];
  eligible: boolean;
  reason: StoredResult["reason"];
  day: string;
  created_at: string;
  public_id: string | null;
};

const toRow = (r: StoredResult): ResultRow => ({
  session_id: r.session,
  player: r.player,
  country: r.country,
  rounds: r.rounds,
  median_ms: r.median,
  device: r.device,
  eligible: r.eligible,
  reason: r.reason,
  day: r.day,
  created_at: new Date(r.createdAt).toISOString(),
  public_id: r.challenge,
});
const fromRow = (r: ResultRow): StoredResult => ({
  session: r.session_id,
  player: r.player,
  country: r.country,
  rounds: r.rounds,
  median: r.median_ms,
  device: r.device,
  eligible: r.eligible,
  reason: r.reason,
  day: r.day,
  createdAt: Date.parse(r.created_at),
  challenge: r.public_id,
});

/** Server-only. Requires the service role key; never import from client code. */
export function supabaseStore(url: string, serviceRole: string): ReflexStore {
  const db = createClient(url, serviceRole, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return {
    async createSession(s) {
      await db
        .from("wsb_sessions")
        .insert({
          id: s.id,
          player: s.player,
          country: s.country,
          issued_at: new Date(s.issuedAt).toISOString(),
          expires_at: new Date(s.expiresAt).toISOString(),
        })
        .throwOnError();
    },
    async getSession(id) {
      const { data } = await db
        .from("wsb_sessions")
        .select("id, player, country, issued_at, expires_at")
        .eq("id", id)
        .maybeSingle()
        .throwOnError();
      return data
        ? {
            id: data.id,
            player: data.player,
            country: data.country,
            issuedAt: Date.parse(data.issued_at),
            expiresAt: Date.parse(data.expires_at),
          }
        : null;
    },
    async countSessions(player, since) {
      const { count } = await db
        .from("wsb_sessions")
        .select("id", { count: "exact", head: true })
        .eq("player", player)
        .gte("issued_at", new Date(since).toISOString())
        .throwOnError();
      return count ?? 0;
    },
    async saveResult(result) {
      // The primary key on session_id makes this insert-once. A retry or a
      // concurrent duplicate gets nothing back and reads the stored row.
      const { data } = await db
        .from("wsb_results")
        .upsert(toRow(result), {
          onConflict: "session_id",
          ignoreDuplicates: true,
        })
        .select()
        .throwOnError();
      if (data?.length) return { created: true, result };
      const { data: existing } = await db
        .from("wsb_results")
        .select()
        .eq("session_id", result.session)
        .single()
        .throwOnError();
      return { created: false, result: fromRow(existing as ResultRow) };
    },
    async firstEligible(player, day) {
      const { data } = await db
        .from("wsb_results")
        .select("session_id")
        .eq("player", player)
        .eq("day", day)
        .eq("eligible", true)
        .order("created_at")
        .limit(1)
        .maybeSingle()
        .throwOnError();
      return data?.session_id ?? null;
    },
    async getChallenge(id) {
      const { data } = await db
        .from("wsb_results")
        .select("public_id, country, median_ms, rounds, day")
        .eq("public_id", id)
        .maybeSingle()
        .throwOnError();
      return data
        ? {
            id: data.public_id,
            country: data.country,
            median: data.median_ms,
            rounds: data.rounds,
            day: data.day,
          }
        : null;
    },
    async rankings(from, to) {
      const { data } = await db
        .rpc("wsb_rankings", { from_day: from, to_day: to })
        .throwOnError();
      return (
        data as { country: string; score: number; players: number }[]
      ).map((r) => ({
        country: r.country,
        score: Number(r.score),
        players: Number(r.players),
      }));
    },
  };
}
