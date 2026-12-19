import { supabaseStore } from "./supabase";

/**
 * Online play stays off until WSB_ONLINE=1 and server-only Supabase
 * credentials are present. Without them the game keeps working locally and
 * the API answers 503, so local development never needs cloud access.
 */
export function onlineStore() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (process.env.WSB_ONLINE !== "1" || !url || !key) return null;
  return supabaseStore(url, key);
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
