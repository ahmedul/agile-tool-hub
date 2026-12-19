import { createHash } from "node:crypto";
import {
  assess,
  challengeId,
  hourlySessions,
  newChallengeId,
  median,
  resultRequest,
  sessionLife,
  sessionRequest,
} from "./rules";
import {
  defaultMinPlayers,
  periodRange,
  periodRequest,
  rankTable,
} from "./ranking";
import type { ReflexStore } from "./store";

const maxBody = 2048;
const reply = (status: number, body: unknown = null) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * The browser keeps a random UUID. We only ever store its hash, so a leaked
 * table cannot be matched back to a browser's local storage.
 */
export const anonymous = (player: string) =>
  createHash("sha256")
    .update("wsb:" + player)
    .digest("hex");

async function read(request: Request) {
  if (Number(request.headers.get("content-length")) > maxBody) return null;
  const text = await request.text();
  if (text.length > maxBody) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export async function startSession(
  request: Request,
  store: ReflexStore,
  now = Date.now(),
) {
  const parsed = sessionRequest.safeParse(await read(request));
  if (!parsed.success) return reply(400, { error: "invalid" });
  const player = anonymous(parsed.data.player);
  if ((await store.countSessions(player, now - 3600_000)) >= hourlySessions)
    return reply(429, { error: "slow_down" });
  const session = {
    id: crypto.randomUUID(),
    player,
    country: parsed.data.country,
    issuedAt: now,
    expiresAt: now + sessionLife,
  };
  await store.createSession(session);
  return reply(201, { session: session.id, expiresAt: session.expiresAt });
}

export async function submitResult(
  request: Request,
  store: ReflexStore,
  now = Date.now(),
) {
  const parsed = resultRequest.safeParse(await read(request));
  if (!parsed.success) return reply(400, { error: "invalid" });
  const { session: id, rounds, device } = parsed.data;
  const player = anonymous(parsed.data.player);
  const session = await store.getSession(id);
  // A session that belongs to another browser looks the same as a missing one.
  if (!session || session.player !== player)
    return reply(404, { error: "unknown_session" });
  if (now > session.expiresAt) return reply(410, { error: "expired" });

  const verdict = assess(session, rounds, now);
  const { created, result } = await store.saveResult({
    session: id,
    player,
    country: session.country,
    rounds,
    median: median(rounds),
    device,
    eligible: verdict.eligible,
    reason: verdict.eligible ? null : verdict.reason,
    day: new Date(now).toISOString().slice(0, 10),
    createdAt: now,
    challenge: verdict.eligible ? newChallengeId() : null,
  });
  // Retrying the same submission is safe. Changing it after the fact is not.
  if (
    !created &&
    (result.device !== device || result.rounds.join() !== rounds.join())
  )
    return reply(409, { error: "already_submitted" });
  // The reason stays server-side: telling clients which check failed would
  // only help someone tune a forged submission.
  // Only the browser's first eligible game of the UTC day enters rankings.
  const counted =
    result.eligible && (await store.firstEligible(player, result.day)) === id;
  return reply(created ? 201 : 200, {
    median: result.median,
    eligible: result.eligible,
    counted,
    challenge: result.challenge,
  });
}

/** Public data behind a challenge link, or null for unknown/invalid IDs. */
export async function loadChallenge(store: ReflexStore, id: string) {
  return challengeId.safeParse(id).success ? store.getChallenge(id) : null;
}

/** Public, cacheable country table. Contains no player-level data. */
export async function getRankings(
  request: Request,
  store: ReflexStore,
  now = Date.now(),
  minPlayers = defaultMinPlayers,
) {
  const period = periodRequest.safeParse(
    new URL(request.url).searchParams.get("period") ?? "day",
  );
  if (!period.success) return reply(400, { error: "invalid" });
  const { from, to } = periodRange(period.data, now);
  const table = rankTable(await store.rankings(from, to), minPlayers);
  return Response.json(
    { period: period.data, from, to, minPlayers, ...table },
    {
      headers: {
        // Rankings move slowly; let the CDN absorb traffic spikes.
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}
