import { describe, it, expect, beforeEach } from "vitest";
import {
  anonymous,
  startSession,
  submitResult,
} from "@/games/reflex/server/handlers";
import {
  memoryStore,
  type ReflexStore,
  type StoredResult,
} from "@/games/reflex/server/store";
import { assess, hourlySessions, sessionLife } from "@/games/reflex/server/rules";

const player = "6f1c1c1e-3a43-4a8e-9b3a-0c7f2d0b9a11";
const other = "0b7f7d3e-5d1a-4c55-8a0e-2f3c4d5e6f70";
const rounds = [251, 242, 247, 238, 263];
const t0 = Date.UTC(2026, 11, 19, 12);
const played = t0 + 30_000;

const post = (body: unknown) =>
  new Request("http://test/api", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

let store: ReflexStore;
async function open(country = "DE", who = player, now = t0) {
  const res = await startSession(post({ player: who, country }), store, now);
  expect(res.status).toBe(201);
  return (await res.json()).session as string;
}
const submit = (body: object, now = played) =>
  submitResult(post({ player, rounds, device: "touch", ...body }), store, now);

beforeEach(() => {
  store = memoryStore();
});

describe("sessions", () => {
  it("issues an expiring session and stores only a hashed player", async () => {
    const res = await startSession(post({ player, country: "DE" }), store, t0);
    const body = await res.json();
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(body.expiresAt).toBe(t0 + sessionLife);
    const session = await store.getSession(body.session);
    expect(session?.player).toBe(anonymous(player));
    expect(session?.player).not.toContain(player);
  });

  it.each([
    ["unknown country", { player, country: "XX" }],
    ["lowercase code", { player, country: "de" }],
    ["non-uuid player", { player: "me", country: "DE" }],
    ["extra fields", { player, country: "DE", score: 1 }],
    ["malformed JSON", "{"],
  ])("rejects %s", async (_, body) => {
    expect((await startSession(post(body), store, t0)).status).toBe(400);
  });

  it("rejects oversized bodies", async () => {
    const big = post({ player, country: "DE", pad: "x".repeat(3000) });
    expect((await startSession(big, store, t0)).status).toBe(400);
  });

  it("limits sessions per player per hour", async () => {
    for (let i = 0; i < hourlySessions; i++) await open("DE", player, t0 + i);
    const res = await startSession(post({ player, country: "DE" }), store, t0 + 100);
    expect(res.status).toBe(429);
    // Other browsers and the next hour are unaffected.
    await open("DE", other, t0 + 100);
    await open("DE", player, t0 + 3600_001 + hourlySessions);
  });
});

describe("results", () => {
  it("recomputes the median on the server and ranks a plausible game", async () => {
    const session = await open();
    const res = await submit({ session });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ median: 247, eligible: true });
  });

  it("takes the country from the session, not the client", async () => {
    const session = await open("JP");
    expect((await submit({ session, country: "DE" })).status).toBe(400);
    await submit({ session });
    // Saving the same session again returns the stored row unchanged.
    const { created, result } = await store.saveResult({
      session,
    } as StoredResult);
    expect(created).toBe(false);
    expect(result.country).toBe("JP");
    expect(result.player).toBe(anonymous(player));
  });

  it("is idempotent for retries and refuses changed resubmissions", async () => {
    const session = await open();
    expect((await submit({ session })).status).toBe(201);
    const retry = await submit({ session });
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual({ median: 247, eligible: true });
    expect((await submit({ session, rounds: [200, 201, 202, 203, 204] })).status).toBe(409);
    expect((await submit({ session, device: "mouse" })).status).toBe(409);
  });

  it.each([
    ["four rounds", { rounds: [250, 250, 250, 250] }],
    ["six rounds", { rounds: [...rounds, 250] }],
    ["zero", { rounds: [0, 242, 247, 238, 263] }],
    ["over the timeout", { rounds: [10001, 242, 247, 238, 263] }],
    ["fractions", { rounds: [250.5, 242, 247, 238, 263] }],
    ["strings", { rounds: ["250", 242, 247, 238, 263] }],
    ["unknown device", { device: "bot" }],
  ])("rejects %s", async (_, change) => {
    const session = await open();
    expect((await submit({ session, ...change })).status).toBe(400);
  });

  it("hides sessions from other players and unknown ids alike", async () => {
    const session = await open();
    const stolen = await submitResult(
      post({ session, player: other, rounds, device: "touch" }),
      store,
      played,
    );
    expect(stolen.status).toBe(404);
    expect((await submit({ session: crypto.randomUUID() })).status).toBe(404);
  });

  it("refuses expired sessions", async () => {
    const session = await open();
    expect((await submit({ session }, t0 + sessionLife + 1)).status).toBe(410);
  });

  it("keeps implausible games as unranked practice", async () => {
    for (const [change, now] of [
      [{ rounds: [95, 242, 247, 238, 263] }, played],
      [{ rounds: [250, 250, 250, 250, 250] }, played],
      [{}, t0 + 5000],
    ] as const) {
      const session = await open();
      const res = await submit({ session, ...change }, now);
      expect(res.status).toBe(201);
      expect((await res.json()).eligible).toBe(false);
    }
  });
});

describe("assess", () => {
  const session = { id: "", player: "", country: "DE", issuedAt: 0, expiresAt: 1 };
  it("needs at least five minimum waits plus the reactions to have passed", () => {
    const minimum = 5 * 1500 + 1241;
    expect(assess(session, rounds, minimum - 1000).eligible).toBe(true);
    expect(assess(session, rounds, minimum - 1001)).toEqual({
      eligible: false,
      reason: "timing",
    });
  });
  it("accepts 100 ms but not 99 ms rounds", () => {
    expect(assess(session, [100, 242, 247, 238, 263], 1e6).eligible).toBe(true);
    expect(assess(session, [99, 242, 247, 238, 263], 1e6)).toEqual({
      eligible: false,
      reason: "fast_round",
    });
  });
});
