export const reflex = {
  id: "reflex",
  unit: "ms",
  rounds: 5,
  direction: "lower",
  inputs: ["pointer", "keyboard"],
  timeout: 10000,
} as const;

export type Stage =
  | "IDLE"
  | "READY"
  | "WAITING"
  | "GO"
  | "ROUND_RESULT"
  | "FALSE_START"
  | "INTERRUPTED"
  | "COMPLETE";
export type State = { stage: Stage; times: number[] };
export const initial: State = { stage: "IDLE", times: [] };
export function median(times: number[]) {
  if (
    times.length !== reflex.rounds ||
    times.some((n) => !Number.isInteger(n) || n < 1 || n > reflex.timeout)
  )
    throw new RangeError("Invalid run");
  return [...times].sort((a, b) => a - b)[2];
}
export function delay() {
  const value = crypto.getRandomValues(new Uint32Array(1))[0];
  return 1500 + Math.floor((value / 2 ** 32) * 3001);
}
export function timed(stage: Stage) {
  return stage === "READY" || stage === "WAITING" || stage === "GO";
}
export type Action =
  | { type: "start" | "wait" | "go" | "reset" | "interrupt" }
  | { type: "press"; elapsed: number };
export function transition(state: State, action: Action): State {
  const { stage, times } = state;
  switch (action.type) {
    case "reset":
      return initial;
    case "start":
      return timed(stage)
        ? state
        : { stage: "READY", times: stage === "COMPLETE" ? [] : times };
    case "wait":
      return stage === "READY" ? { stage: "WAITING", times } : state;
    case "go":
      return stage === "WAITING" ? { stage: "GO", times } : state;
    case "interrupt":
      return timed(stage) ? { stage: "INTERRUPTED", times } : state;
    case "press": {
      if (stage === "READY" || stage === "WAITING")
        return { stage: "FALSE_START", times };
      if (stage !== "GO") return state;
      const ms = Math.round(action.elapsed);
      if (!Number.isFinite(ms) || ms > reflex.timeout)
        return { stage: "INTERRUPTED", times };
      if (ms < 1) return { stage: "FALSE_START", times };
      const next = [...times, ms];
      return {
        stage: next.length === reflex.rounds ? "COMPLETE" : "ROUND_RESULT",
        times: next,
      };
    }
  }
}

export const historyLimit = 50;
export type Run = { country: string; times: number[]; at: number };
export function best(runs: Run[]) {
  return runs.reduce<number | null>(
    (b, run) => Math.min(b ?? Infinity, median(run.times)),
    null,
  );
}
export function record(runs: Run[], run: Run) {
  const all = [run, ...runs];
  const high = best(all);
  const recent = all.slice(0, historyLimit);
  const fastest = all.find((r) => median(r.times) === high);
  if (fastest && !recent.includes(fastest)) recent.push(fastest);
  return recent;
}

// Compare recent local games only. The optional archived personal record is
// deliberately excluded to avoid giving its country extra weight.
export function standings(runs: Run[]) {
  const groups = new Map<string, number[]>();
  for (const run of runs.slice(0, historyLimit)) {
    const group = groups.get(run.country) ?? [];
    group.push(median(run.times));
    groups.set(run.country, group);
  }
  const scores = Array.from(groups, ([country, times]) => {
    times.sort((a, b) => a - b);
    const mid = Math.floor(times.length / 2);
    const score =
      times.length % 2 ? times[mid] : (times[mid - 1] + times[mid]) / 2;
    return { country, score, count: times.length };
  }).sort((a, b) => a.score - b.score || a.country.localeCompare(b.country));
  let rank = 0;
  return scores.map((row, i) => {
    if (row.score !== scores[i - 1]?.score) rank = i + 1;
    return { ...row, rank };
  });
}
