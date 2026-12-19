import { submitResult } from "@/games/reflex/server/handlers";
import { guarded, offline, onlineStore } from "@/games/reflex/server/online";

export async function POST(request: Request) {
  const store = onlineStore();
  if (!store) return offline();
  return guarded(() => submitResult(request, store));
}
