import { describe, it, expect, beforeEach } from "vitest";
import {
  anonymous,
  getRankings,
  loadChallenge,
  startSession,
  submitResult,
} from "@/games/reflex/server/handlers";
import {
  countryScores,
  periodRange,
  rankTable,
} from "@/games/reflex/server/ranking";
import {
  memoryStore,
  type ReflexStore,
  type StoredResult,
} from "@/games/reflex/server/store";
import {
  assess,
  hourlySessions,
  newChallengeId,
  sessionLife,
} from "@/games/reflex/server/rules";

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
    const res = await startSession(
      post({ player, country: "DE" }),
      store,
      t0 + 100,
    );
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
    expect(await res.json()).toMatchObject({
      median: 247,
      eligible: true,
      counted: true,
    });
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
    expect(await retry.json()).toMatchObject({
      median: 247,
      eligible: true,
      counted: true,
    });
    expect(
      (await submit({ session, rounds: [200, 201, 202, 203, 204] })).status,
    ).toBe(409);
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
  const session = {
    id: "",
    player: "",
    country: "DE",
    issuedAt: 0,
    expiresAt: 1,
  };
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

describe("daily ranked game", () => {
  it("counts only the first eligible game of the UTC day, also on retry", async () => {
    const practice = await open();
    await submit({ session: practice, rounds: [90, 242, 247, 238, 263] });
    const first = await open();
    const second = await open();
    expect((await (await submit({ session: first })).json()).counted).toBe(
      true,
    );
    expect((await (await submit({ session: second })).json()).counted).toBe(
      false,
    );
    expect((await (await submit({ session: first })).json()).counted).toBe(
      true,
    );
    // The next UTC day starts fresh.
    const tomorrow = await open("DE", player, t0 + 86_400_000);
    const res = await submit({ session: tomorrow }, t0 + 86_400_000 + 30_000);
    expect((await res.json()).counted).toBe(true);
  });
});

describe("ranking policy", () => {
  const row = (
    player: string,
    day: string,
    country: string,
    median: number,
    createdAt: number,
  ) => ({ player, day, country, median, createdAt });

  it("uses each browser's first game per day and its latest flag", () => {
    const scores = countryScores([
      row("a", "2026-12-14", "DE", 300, 1),
      row("a", "2026-12-14", "DE", 150, 2), // second game that day: ignored
      row("a", "2026-12-15", "FR", 260, 3), // latest flag wins
      row("b", "2026-12-15", "DE", 240, 4),
    ]);
    expect(scores).toEqual(
      expect.arrayContaining([
        { country: "FR", score: 280, players: 1 },
        { country: "DE", score: 240, players: 1 },
      ]),
    );
    expect(scores).toHaveLength(2);
  });

  it("averages the middle two for even counts and rounds to 0.1 ms", () => {
    expect(
      countryScores([
        row("a", "d", "DE", 241, 1),
        row("b", "d", "DE", 250, 1),
        row("c", "d", "DE", 260, 1),
        row("e", "d", "DE", 300, 1),
      ]),
    ).toEqual([{ country: "DE", score: 255, players: 4 }]);
    expect(
      countryScores([row("a", "d", "JP", 241, 1), row("a", "e", "JP", 244, 2)]),
    ).toEqual([{ country: "JP", score: 242.5, players: 1 }]);
  });

  it("separates provisional countries and shares ranks on ties", () => {
    const table = rankTable(
      [
        { country: "DE", score: 250, players: 25 },
        { country: "FR", score: 250, players: 20 },
        { country: "JP", score: 240, players: 30 },
        { country: "BR", score: 200, players: 19 },
      ],
      20,
    );
    expect(table.established.map((r) => [r.country, r.rank])).toEqual([
      ["JP", 1],
      ["DE", 2],
      ["FR", 2],
    ]);
    expect(table.provisional).toEqual([
      { country: "BR", score: 200, players: 19, rank: null },
    ]);
  });

  it("uses UTC days and Monday-based weeks", () => {
    const fri = Date.UTC(2026, 11, 18, 23, 59);
    expect(periodRange("day", fri)).toEqual({
      from: "2026-12-18",
      to: "2026-12-18",
    });
    expect(periodRange("week", fri)).toEqual({
      from: "2026-12-14",
      to: "2026-12-18",
    });
    const sun = Date.UTC(2026, 11, 20, 12);
    expect(periodRange("week", sun).from).toBe("2026-12-14");
    const mon = Date.UTC(2026, 11, 21, 0, 0);
    expect(periodRange("week", mon).from).toBe("2026-12-21");
  });
});

describe("rankings endpoint", () => {
  it("returns a cacheable table without player data", async () => {
    for (const [who, country] of [
      [player, "DE"],
      [other, "FR"],
    ]) {
      const session = await open(country, who);
      await submitResult(
        post({ session, player: who, rounds, device: "mouse" }),
        store,
        played,
      );
    }
    const res = await getRankings(
      new Request("http://test/api?period=week"),
      store,
      played,
      1,
    );
    expect(res.headers.get("cache-control")).toContain("s-maxage=60");
    const body = await res.json();
    expect(body.period).toBe("week");
    expect(body.established.map((r: { rank: number }) => r.rank)).toEqual([
      1, 1,
    ]);
    expect(JSON.stringify(body)).not.toContain(anonymous(player));
  });

  it("defaults to today and rejects unknown periods", async () => {
    const ok = await getRankings(new Request("http://test/api"), store, played);
    expect((await ok.json()).period).toBe("day");
    const bad = await getRankings(
      new Request("http://test/api?period=year"),
      store,
      played,
    );
    expect(bad.status).toBe(400);
  });
});

describe("challenges", () => {
  it("gives plausible results a public ID that reveals only the score", async () => {
    const session = await open("BR");
    const body = await (await submit({ session })).json();
    expect(body.challenge).toMatch(/^[A-Za-z0-9]{10}$/);
    const again = await (await submit({ session })).json();
    expect(again.challenge).toBe(body.challenge);
    const challenge = await loadChallenge(store, body.challenge);
    expect(challenge).toEqual({
      id: body.challenge,
      country: "BR",
      median: 247,
      rounds,
      day: "2026-12-19",
    });
    const text = JSON.stringify(challenge);
    expect(text).not.toContain(session);
    expect(text).not.toContain(anonymous(player));
  });

  it("gives practice-only results no challenge", async () => {
    const session = await open();
    const res = await submit({ session, rounds: [250, 250, 250, 250, 250] });
    expect((await res.json()).challenge).toBeNull();
  });

  it("rejects malformed and unknown IDs without a lookup", async () => {
    expect(await loadChallenge(store, "../../etc")).toBeNull();
    expect(await loadChallenge(store, "AAAAAAAAAA")).toBeNull();
  });

  it("generates unbiased base62 IDs", () => {
    const ids = new Set(Array.from({ length: 2000 }, newChallengeId));
    expect(ids.size).toBe(2000);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9]{10}$/);
  });
});
