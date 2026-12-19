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
};

/** Storage the game server needs. Supabase in production, memory in tests. */
export interface ReflexStore {
  createSession(session: Session): Promise<void>;
  getSession(id: string): Promise<Session | null>;
  countSessions(player: string, since: number): Promise<number>;
  /** Insert once per session. Returns the stored row and whether it is new. */
  saveResult(
    result: StoredResult,
  ): Promise<{ created: boolean; result: StoredResult }>;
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
  };
}
