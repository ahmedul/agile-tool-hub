import { useState } from "react";
import {
  ChevronDown,
  Crown,
  FlagTriangleRight,
  Globe2,
  Trophy,
} from "lucide-react";
import { standings, type Run } from "../game/reflex";
import { country } from "../lib/countries";
import type { Copy } from "../copy/strings";
import { Flag } from "./Picker";

export function Rankings({
  t,
  runs,
  selected,
  pick,
}: {
  t: Copy;
  runs: Run[];
  selected: string;
  pick: () => void;
}) {
  const [world, setWorld] = useState(false);
  const rows = standings(runs);
  return (
    <section id="rankings">
      <h2>
        <Trophy />
        {t.rankingTitle}
      </h2>
      <div className="boards">
        <button aria-pressed={!world} onClick={() => setWorld(false)}>
          {t.device}
        </button>
        <button aria-pressed={world} onClick={() => setWorld(true)}>
          <Globe2 size={16} />
          {t.world}
        </button>
      </div>
      {world ? (
        <>
          <h3>{t.launch}</h3>
          <p>{t.empty}</p>
          <details>
            <summary>
              {t.method}
              <ChevronDown />
            </summary>
            <p>{t.rules}</p>
          </details>
        </>
      ) : (
        <>
          {rows.length > 0 ? (
            <ol className="ranks">
              {rows.map(({ country: code, score, count, rank }) => (
                <li
                  key={code}
                  className={rank === 1 ? "gold" : ""}
                  aria-current={code === selected}
                >
                  <b>#{rank}</b>
                  <Flag code={code} />
                  <span>
                    {country(code, t.locale)}{" "}
                    {rank === 1 && <Crown size={16} />}
                    <small>
                      {count} {count === 1 ? t.oneGame : t.games}
                      {selected === code ? " · " + t.yours : ""}
                    </small>
                  </span>
                  <strong>{score.toLocaleString(t.locale)} ms</strong>
                </li>
              ))}
            </ol>
          ) : (
            <h3>{t.launch}</h3>
          )}
          <p>{rows.length ? t.deviceRules : t.first}</p>
          <button className="textlink" onClick={pick}>
            <FlagTriangleRight size={17} />
            {rows.length ? t.another : t.choose}
          </button>
        </>
      )}
    </section>
  );
}
