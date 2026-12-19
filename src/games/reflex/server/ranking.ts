import { z } from "zod";

export const periods = ["day", "week", "all"] as const;
export type Period = (typeof periods)[number];
export const periodRequest = z.enum(periods);

/** Browsers a country needs in a period before it gets an established rank. */
export const defaultMinPlayers = 20;
/** First UTC day of public play. All-time rankings start here. */
export const launchDay = "2026-01-01";

export type CountryScore = { country: string; score: number; players: number };
export type RankedCountry = CountryScore & { rank: number | null };

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Inclusive UTC day range for a period. Weeks start on Monday. */
export function periodRange(period: Period, now: number) {
  const to = day(now);
  if (period === "day") return { from: to, to };
  if (period === "all") return { from: launchDay, to };
  const weekday = (new Date(now).getUTCDay() + 6) % 7;
  return { from: day(now - weekday * 86_400_000), to };
}

function middle(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export type EligibleRow = {
  player: string;
  day: string;
  country: string;
  median: number;
  createdAt: number;
};

/**
 * Reference implementation of the ranking policy. The SQL function
 * `wsb_rankings` must return the same numbers; tests compare the two.
 *
 * 1. Only each browser's first eligible game per UTC day counts.
 * 2. Each browser gets one score: the median of those daily games, under the
 *    flag of its latest counted game, so frequent play adds no extra weight.
 * 3. A country's score is the median of its browsers' scores.
 */
export function countryScores(rows: EligibleRow[]): CountryScore[] {
  const firsts = new Map<string, EligibleRow>();
  for (const row of rows) {
    const key = row.player + "|" + row.day;
    const seen = firsts.get(key);
    if (!seen || row.createdAt < seen.createdAt) firsts.set(key, row);
  }
  const players = new Map<string, { scores: number[]; latest: EligibleRow }>();
  for (const row of firsts.values()) {
    const p = players.get(row.player);
    if (!p) players.set(row.player, { scores: [row.median], latest: row });
    else {
      p.scores.push(row.median);
      if (row.createdAt > p.latest.createdAt) p.latest = row;
    }
  }
  const countries = new Map<string, number[]>();
  for (const { scores, latest } of players.values()) {
    const list = countries.get(latest.country) ?? [];
    list.push(middle(scores));
    countries.set(latest.country, list);
  }
  return Array.from(countries, ([country, scores]) => ({
    country,
    score: Math.round(middle(scores) * 10) / 10,
    players: scores.length,
  }));
}

/**
 * Countries with enough browsers get a shared-on-ties rank. The rest are
 * listed as provisional, ordered by score but unranked.
 */
export function rankTable(scores: CountryScore[], minPlayers: number) {
  const order = (a: CountryScore, b: CountryScore) =>
    a.score - b.score ||
    b.players - a.players ||
    a.country.localeCompare(b.country);
  const established = scores.filter((s) => s.players >= minPlayers).sort(order);
  let rank = 0;
  return {
    established: established.map((row, i): RankedCountry => {
      if (row.score !== established[i - 1]?.score) rank = i + 1;
      return { ...row, rank };
    }),
    provisional: scores
      .filter((s) => s.players < minPlayers)
      .sort(order)
      .map((row): RankedCountry => ({ ...row, rank: null })),
  };
}
