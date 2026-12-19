import { useEffect, useState } from "react";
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
import { online, rankings, type Row, type Table } from "../lib/online";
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
          {online ? (
            <WorldBoard t={t} selected={selected} />
          ) : (
            <>
              <h3>{t.launch}</h3>
              <p>{t.empty}</p>
            </>
          )}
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

const periods = ["day", "week", "all"] as const;

function WorldBoard({ t, selected }: { t: Copy; selected: string }) {
  const [period, setPeriod] = useState<Table["period"]>("day");
  const [tries, setTries] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    table: Table | null;
  }>();
  const key = period + tries;
  useEffect(() => {
    let gone = false;
    void rankings(period).then((table) => {
      if (!gone) setResult({ key, table });
    });
    return () => {
      gone = true;
    };
  }, [period, key]);
  const ready = result?.key === key ? result : undefined;
  const table = ready?.table;
  const ms = (n: number) =>
    n.toLocaleString(t.locale, { maximumFractionDigits: 1 }) + " ms";
  const list = (rows: Row[]) =>
    rows.map(({ country: code, score, players, rank }) => (
      <li
        key={code}
        className={rank === 1 ? "gold" : ""}
        aria-current={code === selected}
      >
        <b>{rank ? "#" + rank : "–"}</b>
        <Flag code={code} />
        <span>
          {country(code, t.locale)} {rank === 1 && <Crown size={16} />}
          <small>
            {players} {players === 1 ? t.onePlayer : t.players}
            {selected === code ? " · " + t.yours : ""}
          </small>
        </span>
        <strong>{ms(score)}</strong>
      </li>
    ));
  return (
    <div className="world" aria-busy={!ready}>
      <div className="formats" role="group" aria-label={t.period}>
        {periods.map((p, i) => (
          <button
            key={p}
            aria-pressed={period === p}
            onClick={() => setPeriod(p)}
          >
            {[t.today, t.week, t.allTime][i]}
          </button>
        ))}
      </div>
      {!ready ? (
        <p role="status">{t.loading}</p>
      ) : !table ? (
        <>
          <p role="alert">{t.loadFailed}</p>
          <button className="textlink" onClick={() => setTries(tries + 1)}>
            {t.tryAgain}
          </button>
        </>
      ) : !table.established.length && !table.provisional.length ? (
        <>
          <h3>{t.launch}</h3>
          <p>{t.noScores}</p>
        </>
      ) : (
        <>
          {table.established.length > 0 && (
            <ol className="ranks">{list(table.established)}</ol>
          )}
          {table.provisional.length > 0 && (
            <>
              <h3>{t.provisional}</h3>
              <p>
                {t.provisionalBefore} {table.minPlayers} {t.provisionalAfter}
              </p>
              <ul className="ranks provisional">{list(table.provisional)}</ul>
            </>
          )}
        </>
      )}
    </div>
  );
}
