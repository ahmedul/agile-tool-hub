import { describe, it, expect } from "vitest";
import {
  initial,
  transition,
  median,
  record,
  best,
  standings,
  delay,
  type State,
} from "@/games/reflex/game/reflex";
import { parseMemory, empty } from "@/games/reflex/lib/local";
import { searchCountries, pickerOrder } from "@/games/reflex/lib/countries";

const run = (country: string, ms: number, at = 1) => ({
  country,
  at,
  times: [ms, ms + 1, ms - 1, ms + 3, ms - 2],
});
const go = (state: State) =>
  transition(
    transition(transition(state, { type: "start" }), { type: "wait" }),
    { type: "go" },
  );
describe("World Reflex Battle", () => {
  it("uses the third time in sorted order and preserves round order", () => {
    const times = [520, 350, 119, 255, 140];
    expect(median(times)).toBe(255);
    expect(times[0]).toBe(520);
  });
  it("rejects malformed, impossible and incomplete scores", () => {
    for (const times of [
      [],
      [1, 2, 3, 4],
      [1, 2, 3, 4, 5, 6],
      ...[0, -1, 1.3, NaN, Infinity, 10001].map((x) => [100, 200, 300, 400, x]),
    ])
      expect(() => median(times)).toThrow();
  });
  it("keeps random waits in the 1.5–4.5 second interval", () => {
    for (let i = 0; i < 100; i++) {
      const n = delay();
      expect(n).toBeGreaterThanOrEqual(1500);
      expect(n).toBeLessThanOrEqual(4500);
    }
  });
  it("completes five rounds, ignores duplicate input and starts a fresh replay", () => {
    let state = initial;
    for (let i = 1; i <= 5; i++) {
      state = transition(go(state), { type: "press", elapsed: 200.4 + i });
      expect(state.stage).toBe(i === 5 ? "COMPLETE" : "ROUND_RESULT");
      expect(transition(state, { type: "press", elapsed: 555 })).toBe(state);
    }
    expect(state.times).toEqual([201, 202, 203, 204, 205]);
    expect(transition(state, { type: "start" })).toEqual({
      stage: "READY",
      times: [],
    });
  });
  it("drops false starts, interrupted and expired rounds while retaining earlier rounds", () => {
    for (const stage of ["READY", "WAITING", "GO"] as const) {
      const state = { stage, times: [200] };
      const interrupted = transition(state, { type: "interrupt" });
      expect(interrupted).toEqual({ stage: "INTERRUPTED", times: [200] });
      expect(transition(interrupted, { type: "go" })).toBe(interrupted);
      expect(transition(state, { type: "press", elapsed: 0 })).toEqual({
        stage: "FALSE_START",
        times: [200],
      });
      expect(go(interrupted).times).toEqual([200]);
    }
    expect(
      transition(go(initial), { type: "press", elapsed: 10001 }).stage,
    ).toBe("INTERRUPTED");
  });
  it("retains a personal record outside the recent leaderboard window", () => {
    let runs = [run("DE", 145)];
    for (let i = 1; i <= 70; i++)
      runs = record(runs, run("FI", 200 + i, i + 1));
    expect(runs).toHaveLength(51);
    expect(best(runs)).toBe(145);
    expect(best([])).toBeNull();
    expect(standings(runs)).toEqual([
      { country: "FI", rank: 1, count: 50, score: 245.5 },
    ]);
  });
  it("ranks local medians with ties and handles an empty device", () => {
    expect(standings([])).toEqual([]);
    expect(
      standings([
        run("BR", 210),
        run("DE", 209),
        run("BR", 208),
        run("DK", 255),
        run("DK", 256),
      ]),
    ).toEqual([
      { country: "BR", rank: 1, count: 2, score: 209 },
      { country: "DE", rank: 1, count: 1, score: 209 },
      { country: "DK", rank: 3, count: 2, score: 255.5 },
    ]);
  });
  it("sanitizes stored history", () => {
    expect(parseMemory("{")).toEqual(empty);
    expect(
      parseMemory(
        JSON.stringify({
          country: "xx",
          runs: [null, run("ZZ", 400), run("DE", 123), {}, run("US", 0)],
        }),
      ),
    ).toEqual({ ...empty, runs: [run("DE", 123)] });
  });
  it("searches all flags by code or localized name", () => {
    expect(searchCountries("", "en")).toHaveLength(249);
    expect(searchCountries("de", "en")[0]).toBe("DE");
    expect(searchCountries("Osterreich", "de")).toEqual(["AT"]);
    expect(searchCountries("Germany", "de")).toEqual(["DE"]);
  });
});

describe("picker order", () => {
  it("puts the chosen flag first, then popular flags, then every other country once", () => {
    const { list, split } = pickerOrder("NZ", "en");
    expect(list.slice(0, 3)).toEqual(["NZ", "US", "BR"]);
    expect(split).toBe(11);
    expect(new Set(list).size).toBe(list.length);
    expect(list).toHaveLength(searchCountries("", "en").length);
    expect(pickerOrder("DE", "en").split).toBe(10);
    expect(pickerOrder("", "en").list[0]).toBe("US");
  });
});
