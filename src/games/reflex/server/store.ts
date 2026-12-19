import { countryScores, type CountryScore } from "./ranking";
import type { Reason, Session } from "./rules";

export type StoredResult = {
  session: string;
  player: string;
  country: string;
  rounds: number[];
  median: number;
  device: "touch" | "mouse" | "keyboard";
  eligible: boolean;
  reason: Reason | null;
  /** UTC calendar day, YYYY-MM-DD. Daily rankings group on this. */
  day: string;
  createdAt: number;
  /** Public challenge ID; only plausible (eligible) results get one. */
  challenge: string | null;
};

/** What a challenge link may reveal. No player or session identifiers. */
export type Challenge = {
  id: string;
  country: string;
  median: number;
  rounds: number[];
  day: string;
};
export const publicChallenge = (r: StoredResult): Challenge | null =>
  r.challenge
    ? {
        id: r.challenge,
        country: r.country,
        median: r.median,
        rounds: r.rounds,
        day: r.day,
      }
    : null;

/** Storage the game server needs. Supabase in production, memory in tests. */
export interface ReflexStore {
  createSession(session: Session): Promise<void>;
  getSession(id: string): Promise<Session | null>;
  countSessions(player: string, since: number): Promise<number>;
  /** Insert once per session. Returns the stored row and whether it is new. */
  saveResult(
    result: StoredResult,
  ): Promise<{ created: boolean; result: StoredResult }>;
  /** Session id of the player's earliest eligible result that UTC day. */
  firstEligible(player: string, day: string): Promise<string | null>;
  /** Country scores per the policy in ranking.ts, for an inclusive day range. */
  rankings(from: string, to: string): Promise<CountryScore[]>;
  getChallenge(id: string): Promise<Challenge | null>;
}

/** In-memory store for tests. It is not used by any route. */
export function memoryStore(): ReflexStore {
  const sessions = new Map<string, Session>();
  const results = new Map<string, StoredResult>();
  return {
    async createSession(session) {
      if (sessions.has(session.id)) throw new Error("duplicate session");
      sessions.set(session.id, session);
    },
    async getSession(id) {
      return sessions.get(id) ?? null;
    },
    async countSessions(player, since) {
      let n = 0;
      for (const s of sessions.values())
        if (s.player === player && s.issuedAt >= since) n++;
      return n;
    },
    async saveResult(result) {
      const existing = results.get(result.session);
      if (existing) return { created: false, result: existing };
      results.set(result.session, result);
      return { created: true, result };
    },
    async firstEligible(player, day) {
      let first: StoredResult | null = null;
      for (const r of results.values())
        if (r.player === player && r.day === day && r.eligible)
          if (!first || r.createdAt < first.createdAt) first = r;
      return first?.session ?? null;
    },
    async getChallenge(id) {
      for (const r of results.values())
        if (r.challenge === id) return publicChallenge(r);
      return null;
    },
    async rankings(from, to) {
      return countryScores(
        [...results.values()].filter(
          (r) => r.eligible && r.day >= from && r.day <= to,
        ),
      );
    },
  };
}
