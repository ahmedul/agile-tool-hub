// Runs only via scripts/wsb/supabase-check.sh, which starts throwaway Postgres
// and PostgREST containers with the committed migrations applied.
import { beforeAll, describe, it, expect } from "vitest";
import {
  anonymous,
  getRankings,
  loadChallenge,
  startSession,
  submitResult,
} from "@/games/reflex/server/handlers";
import { memoryStore, type StoredResult } from "@/games/reflex/server/store";
import { supabaseStore } from "@/games/reflex/server/supabase";
import { newChallengeId } from "@/games/reflex/server/rules";

const url = process.env.WSB_TEST_SUPABASE_URL;
const key = process.env.WSB_TEST_SERVICE_KEY;
const rounds = [251, 242, 247, 238, 263];
const post = (body: unknown) =>
  new Request("http://test/api", {
    method: "POST",
    body: JSON.stringify(body),
  });

describe.skipIf(!url || !key)("Supabase adapter against PostgREST", () => {
  // Built lazily: describe bodies run even when the suite is skipped.
  let db: ReturnType<typeof supabaseStore>;
  beforeAll(() => {
    db = supabaseStore(url!, key!);
  });

  it("runs a full session, retry, conflict and ranking round trip", async () => {
    const player = crypto.randomUUID();
    const t0 = Date.UTC(2030, 0, 7, 12); // a Monday, far from other test data
    const open = await startSession(post({ player, country: "JP" }), db, t0);
    expect(open.status).toBe(201);
    const { session } = await open.json();
    const body = { session, player, rounds, device: "keyboard" };
    const first = await submitResult(post(body), db, t0 + 30_000);
    expect(first.status).toBe(201);
    expect(await first.json()).toMatchObject({
      median: 247,
      eligible: true,
      counted: true,
    });
    const retry = await submitResult(post(body), db, t0 + 31_000);
    expect(retry.status).toBe(200);
    expect((await retry.json()).counted).toBe(true);
    const changed = await submitResult(
      post({ ...body, rounds: [200, 201, 202, 203, 204] }),
      db,
      t0 + 32_000,
    );
    expect(changed.status).toBe(409);
    const { challenge } = await (
      await submitResult(post(body), db, t0 + 33_000)
    ).json();
    expect(await loadChallenge(db, challenge)).toEqual({
      id: challenge,
      country: "JP",
      median: 247,
      rounds,
      day: "2030-01-07",
    });
    const second = await startSession(
      post({ player, country: "JP" }),
      db,
      t0 + 60_000,
    );
    const s2 = (await second.json()).session;
    const later = await submitResult(
      post({ ...body, session: s2 }),
      db,
      t0 + 90_000,
    );
    expect((await later.json()).counted).toBe(false);
    expect(await db.countSessions(anonymous(player), t0 - 1)).toBe(2);

    const table = await (
      await getRankings(
        new Request("http://test/api?period=day"),
        db,
        t0 + 99_000,
        1,
      )
    ).json();
    expect(table.established).toEqual([
      { country: "JP", score: 247, players: 1, rank: 1 },
    ]);
  });

  it("matches the TypeScript reference on random data", async () => {
    const memory = memoryStore();
    const players = Array.from({ length: 40 }, () =>
      anonymous(crypto.randomUUID()),
    );
    const countries = ["DE", "FR", "JP", "BR", "IN"];
    const days = ["2031-03-02", "2031-03-03", "2031-03-04"];
    const pick = <T>(list: T[]) =>
      list[Math.floor(Math.random() * list.length)];
    let clock = Date.UTC(2031, 2, 2);
    for (let i = 0; i < 300; i++) {
      const id = crypto.randomUUID();
      const player = pick(players);
      const country = pick(countries);
      const session = {
        id,
        player,
        country,
        issuedAt: clock,
        expiresAt: clock + 600_000,
      };
      const times = Array.from(
        { length: 5 },
        () => 150 + Math.floor(Math.random() * 300),
      );
      const eligible = Math.random() > 0.15;
      const result: StoredResult = {
        session: id,
        player,
        country,
        rounds: times,
        median: [...times].sort((a, b) => a - b)[2],
        device: "touch",
        eligible,
        reason: eligible ? null : "timing",
        challenge: eligible ? newChallengeId() : null,
        day: pick(days),
        createdAt: (clock += 1000 + Math.floor(Math.random() * 5000)),
      };
      for (const store of [db, memory]) {
        await store.createSession(session);
        await store.saveResult(result);
      }
      if (result.challenge)
        expect(await db.getChallenge(result.challenge)).toEqual(
          await memory.getChallenge(result.challenge),
        );
    }
    const sort = (rows: { country: string }[]) =>
      [...rows].sort((a, b) => a.country.localeCompare(b.country));
    for (const [from, to] of [
      ["2031-03-02", "2031-03-02"],
      ["2031-03-02", "2031-03-04"],
      ["2031-03-03", "2031-03-04"],
    ]) {
      expect(sort(await db.rankings(from, to))).toEqual(
        sort(await memory.rankings(from, to)),
      );
    }
    for (const player of players.slice(0, 10))
      for (const day of days)
        expect(await db.firstEligible(player, day)).toBe(
          await memory.firstEligible(player, day),
        );
  }, 60_000);
});
