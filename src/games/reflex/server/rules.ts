import { z } from "zod";
import codes from "../lib/codes.json";
import { median, reflex } from "../game/reflex";

/** How long a player has to finish five rounds after the server issues a session. */
export const sessionLife = 10 * 60 * 1000;
/** Sessions one anonymous browser may open per hour before we slow it down. */
export const hourlySessions = 60;
/**
 * Plausibility heuristics, not science. Responses under ~100 ms are commonly
 * treated as anticipation in reaction-time research, so such rounds keep the
 * game as practice instead of ranking it. See docs/world-skill-battle/GAME_RULES.md.
 */
export const fastest = 100;
const shortestWait = 1500;
const clockSlack = 1000;

const countries = new Set<string>(codes);
const id = z.uuid();
export const sessionRequest = z.strictObject({
  player: id,
  country: z.string().refine((c) => countries.has(c)),
});
export const resultRequest = z.strictObject({
  session: id,
  player: id,
  rounds: z
    .array(z.number().int().min(1).max(reflex.timeout))
    .length(reflex.rounds),
  device: z.enum(["touch", "mouse", "keyboard"]),
});
export type ResultRequest = z.infer<typeof resultRequest>;

export type Session = {
  id: string;
  player: string;
  country: string;
  issuedAt: number;
  expiresAt: number;
};

export type Verdict = { eligible: true } | { eligible: false; reason: Reason };
export type Reason = "fast_round" | "repeated" | "timing";

/**
 * Decide whether a well-formed submission may count in rankings. The client
 * clock cannot be trusted, so the server only checks what it can observe:
 * the rounds themselves and how much real time passed since it issued the
 * session. Failing results are kept as practice, never thrown away.
 */
export function assess(
  session: Session,
  rounds: number[],
  receivedAt: number,
): Verdict {
  if (rounds.some((ms) => ms < fastest))
    return { eligible: false, reason: "fast_round" };
  if (new Set(rounds).size === 1)
    return { eligible: false, reason: "repeated" };
  const minimum =
    reflex.rounds * shortestWait + rounds.reduce((a, b) => a + b, 0);
  if (receivedAt - session.issuedAt + clockSlack < minimum)
    return { eligible: false, reason: "timing" };
  return { eligible: true };
}

export { median };

const alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
export const challengeId = z.string().regex(/^[A-Za-z0-9]{10}$/);
/** Ten random base62 characters (~59 bits): unguessable, short to share. */
export function newChallengeId() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  // 248 is the largest multiple of 62 below 256; reject above it for no bias.
  let id = "";
  while (id.length < 10) {
    for (const b of bytes)
      if (b < 248 && id.length < 10) id += alphabet[b % 62];
    crypto.getRandomValues(bytes);
  }
  return id;
}
