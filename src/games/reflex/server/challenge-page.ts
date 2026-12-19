import { cache } from "react";
import { loadChallenge } from "./handlers";
import { onlineStore } from "./online";

/**
 * Load a challenge once per request for both metadata and page. Offline mode,
 * unknown IDs and database errors all read as "no challenge", so visitors get
 * the regular 404 page instead of an error.
 */
export const findChallenge = cache(async (id: string) => {
  const store = onlineStore();
  if (!store) return null;
  try {
    return await loadChallenge(store, id);
  } catch {
    return null;
  }
});
