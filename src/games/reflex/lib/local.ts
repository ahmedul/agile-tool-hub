import { median, historyLimit, type Run } from "../game/reflex";
import codes from "./codes.json";

const key = "wsb.reflex.v1";
export type Memory = { country: string; runs: Run[]; sound: boolean };
export const empty: Memory = { country: "", runs: [], sound: false };
export function parseMemory(text: string): Memory {
  try {
    const data = JSON.parse(text);
    const runs = Array.isArray(data.runs)
      ? data.runs.slice(0, historyLimit + 1).filter((run: Run) => {
          try {
            return (
              codes.includes(run.country) &&
              Number.isSafeInteger(run.at) &&
              run.at > 0 &&
              !!median(run.times)
            );
          } catch {
            return false;
          }
        })
      : [];
    return {
      runs,
      country: codes.includes(data.country) ? data.country : "",
      sound: data.sound === true,
    };
  } catch {
    return empty;
  }
}
export function load() {
  try {
    return parseMemory(localStorage.getItem(key) ?? "{}");
  } catch {
    return empty;
  }
}
export function save(memory: Memory) {
  try {
    localStorage.setItem(key, JSON.stringify(memory));
    return true;
  } catch {
    return false;
  }
}
export function suggest() {
  try {
    const region = new Intl.Locale(navigator.language).region;
    return region && codes.includes(region) ? region : "";
  } catch {
    return "";
  }
}
