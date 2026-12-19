import { getRankings } from "@/games/reflex/server/handlers";
import {
  guarded,
  minPlayers,
  offline,
  onlineStore,
} from "@/games/reflex/server/online";

export async function GET(request: Request) {
  const store = onlineStore();
  if (!store) return offline();
  return guarded(() => getRankings(request, store, Date.now(), minPlayers()));
}
