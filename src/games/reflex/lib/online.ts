import { base } from "./countries";

/** Baked in at build time so the static page states the right privacy text. */
export const online = process.env.NEXT_PUBLIC_WSB_ONLINE === "1";

export type Device = "touch" | "mouse" | "keyboard";
export type Upload =
  | { state: "sending" }
  | {
      state: "done";
      eligible: boolean;
      counted: boolean;
      /** Public challenge ID for this result; null for practice-only games. */
      challenge: string | null;
    }
  | { state: "failed" };
export type Row = {
  country: string;
  score: number;
  players: number;
  rank: number | null;
};
export type Table = {
  period: "day" | "week" | "all";
  minPlayers: number;
  established: Row[];
  provisional: Row[];
};

const key = "wsb.player.v1";
let fallback = "";
/**
 * A random ID for this browser, kept apart from game history so clearing
 * scores does not reset it. The server stores only its hash. When storage is
 * blocked the ID lasts for this page view.
 */
function player() {
  try {
    const saved = localStorage.getItem(key);
    if (saved && /^[0-9a-f-]{36}$/.test(saved)) return saved;
    const id = crypto.randomUUID();
    localStorage.setItem(key, id);
    return id;
  } catch {
    return (fallback ||= crypto.randomUUID());
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(base + "/api/" + path, {
      ...init,
      headers: { "Content-Type": "application/json" },
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Ask for a session before the first round. Never blocks or breaks play. */
export function openSession(country: string) {
  if (!online) return Promise.resolve(null);
  return call<{ session: string }>("sessions", {
    method: "POST",
    body: JSON.stringify({ player: player(), country }),
  }).then((r) => r?.session ?? null);
}

export async function submit(
  session: Promise<string | null> | null,
  rounds: number[],
  device: Device,
): Promise<Upload> {
  const id = await session;
  if (!id) return { state: "failed" };
  const body = JSON.stringify({
    session: id,
    player: player(),
    rounds,
    device,
  });
  // One retry covers a dropped connection; the server makes it idempotent.
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await call<{
      eligible: boolean;
      counted: boolean;
      challenge: string | null;
    }>("results", {
      method: "POST",
      body,
    });
    if (r)
      return {
        state: "done",
        eligible: r.eligible,
        counted: r.counted,
        challenge: r.challenge,
      };
  }
  return { state: "failed" };
}

export function rankings(period: Table["period"]) {
  return call<Table>("rankings?period=" + period);
}
