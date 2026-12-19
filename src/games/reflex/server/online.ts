import { defaultMinPlayers } from "./ranking";
import { supabaseStore } from "./supabase";

/**
 * Online play stays off until NEXT_PUBLIC_WSB_ONLINE=1 and server-only
 * Supabase credentials are present. The flag is public because the static
 * game page must know at build time whether scores leave the device. Without
 * it the game stays local and the API answers 503, so local development never
 * needs cloud access.
 */
export function onlineStore() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (process.env.NEXT_PUBLIC_WSB_ONLINE !== "1" || !url || !key) return null;
  return supabaseStore(url, key);
}

/** WSB_MIN_PLAYERS overrides the established-ranking threshold. */
export function minPlayers() {
  const n = Number(process.env.WSB_MIN_PLAYERS);
  return Number.isInteger(n) && n >= 1 ? n : defaultMinPlayers;
}

export const offline = () =>
  Response.json(
    { error: "offline" },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );

/** Hide database and network details from players. */
export async function guarded(run: () => Promise<Response>) {
  try {
    return await run();
  } catch {
    return Response.json(
      { error: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
