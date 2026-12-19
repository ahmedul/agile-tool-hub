"use client";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  CirclePause,
  FlagTriangleRight,
  Globe2,
  Hand,
  Languages,
  MousePointerClick,
  ShieldCheck,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
  Swords,
  RotateCcw,
  Share2,
  Plus,
  CircleAlert,
} from "lucide-react";
import { useReflex } from "../game/use-reflex";
import { best, median, record, timed, standings } from "../game/reflex";
import { empty, load, save, suggest, type Memory } from "../lib/local";
import { country, favorites, path } from "../lib/countries";
import {
  online,
  openSession,
  submit,
  type Device,
  type Upload,
} from "../lib/online";
import { fill, type Copy } from "../copy/strings";
import type { Challenge } from "../server/store";
import Picker, { Flag } from "./Picker";
import { Rankings } from "./Rankings";
import { Results } from "./Results";

const stepIcons = [FlagTriangleRight, MousePointerClick, Trophy];

export default function Battle({
  t,
  challenge,
}: {
  t: Copy;
  /** Public data of the friend's stored result on a challenge page. */
  challenge?: Challenge;
}) {
  const [memory, setMemory] = useState<Memory>(empty);
  const [unavailable, setUnavailable] = useState(false);
  const [picker, setPicker] = useState<"select" | "start" | null>(null);
  const [suggestion, setSuggestion] = useState("");
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setMemory(load());
      setSuggestion(suggest());
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const code = memory.country || suggestion;
  const { runs, sound } = memory;
  const name = code ? country(code, t.locale) : t.choose;
  function persist(data: Memory) {
    setMemory(data);
    setUnavailable(!save(data));
  }
  const [upload, setUpload] = useState<Upload | null>(null);
  // One session per game. The request starts with the preparation screen and
  // never delays the rounds; a failed request only means a local-only game.
  const session = useRef<Promise<string | null> | null>(null);
  const device = useRef<Device>("keyboard");
  const attempt = useRef(0);
  const game = useReflex((times) => {
    persist({
      ...memory,
      runs: record(runs, { country: code, times, at: Date.now() }),
    });
    if (!online) return;
    const mine = attempt.current;
    setUpload({ state: "sending" });
    void submit(session.current, times, device.current).then((result) => {
      if (attempt.current === mine) setUpload(result);
    });
  }, sound);
  const { stage, times } = game.state;
  const idle = stage === "IDLE";
  const complete = stage === "COMPLETE";
  const active = !idle && !complete;
  const surface = useRef<HTMLButtonElement>(null);
  const advance = useRef<HTMLButtonElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (stage === "READY") surface.current?.focus({ preventScroll: true });
    else if (stage === "COMPLETE") wrap.current?.focus({ preventScroll: true });
    else if (stage !== "IDLE" && !timed(stage))
      advance.current?.focus({ preventScroll: true });
  }, [stage]);
  function start(value: string) {
    if (!value) {
      setPicker("start");
      return;
    }
    if (memory.country !== value) persist({ ...memory, country: value });
    window.scrollTo(0, 0);
    attempt.current++;
    setUpload(null);
    device.current = "keyboard";
    session.current = openSession(value);
    game.start();
  }
  function choose(value: string) {
    setPicker(null);
    if (picker === "start") start(value);
    else persist({ ...memory, country: value });
  }
  function reset() {
    game.reset();
    window.scrollTo(0, 0);
  }
  const inRound = timed(stage);
  const last = times.at(-1);
  const personal = best(runs);
  const board = idle ? standings(runs) : [];
  return (
    <div
      ref={wrap}
      tabIndex={-1}
      className="wsb"
      lang={t.locale}
      id="play"
      data-state={stage}
    >
      <div className="wsbTop">
        <div className="shell row">
          <a
            href={path(t.locale)}
            className="brand"
            aria-label="World Skill Battle"
          >
            <Image
              unoptimized
              src="/wsb/bolt.svg"
              alt=""
              width={49}
              height={44}
            />
            <span>
              World Skill <em>Battle</em>
            </span>
          </a>
          {!active && (
            <nav>
              <a className="selected" href="#play" onClick={reset}>
                {t.play}
              </a>
              <a href="#rankings">{t.rankings}</a>
              <a href="#how">{t.how}</a>
            </nav>
          )}
          <div className="tools">
            {!active && (
              <a
                href={
                  path(t.locale === "en" ? "de" : "en") +
                  (challenge ? "/challenge/" + challenge.id : "")
                }
                aria-label={t.lang}
                title={t.lang}
                className="language"
              >
                <Languages size={18} />
                {t.locale === "en" ? "DE" : "EN"}
              </a>
            )}
            <button
              className="circle"
              aria-pressed={sound}
              aria-label={t.audio}
              title={t.audio}
              onClick={() => persist({ ...memory, sound: !sound })}
            >
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            {active && (
              <button
                className="circle"
                data-exit
                aria-label={t.exit}
                onClick={reset}
              >
                <X />
              </button>
            )}
          </div>
        </div>
      </div>
      {idle && (
        <section className="hero shell">
          <div className="pitch">
            {challenge ? (
              <>
                <p className="kicker">
                  <Swords size={16} /> {t.friendChallenge}
                </p>
                <h1>
                  {t.beatTarget}{" "}
                  <span>
                    {challenge.median} <span className="unit">ms</span>
                  </span>
                </h1>
                <p className="sub">
                  {fill(t.challenged, { ms: challenge.median })}
                </p>
                <p className="setFor">
                  <Flag code={challenge.country} />
                  {t.setFor} {country(challenge.country, t.locale)}
                </p>
              </>
            ) : (
              <>
                <p className="kicker">
                  <Zap size={16} fill="currentColor" /> World Reflex Battle
                </p>
                <h1>
                  {t.headline}
                  <br />
                  {t.middle}
                  <span>{t.highlight}</span>
                </h1>
                <p className="sub">{t.subtitle}</p>
              </>
            )}
            <div className="gameControls">
              <button
                aria-haspopup="dialog"
                className="choose"
                aria-label={t.choose + " · " + name}
                onClick={() => setPicker("select")}
              >
                {code ? <Flag code={code} /> : <Globe2 />}
                <span>{name}</span>
                <ChevronDown size={17} />
              </button>
              <button className="primary" onClick={() => start(code)}>
                {challenge ? t.accept : t.start}
                <ArrowRight size={22} />
              </button>
            </div>
            <div className="heroLinks">
              <a className="textlink" href="#rankings">
                <Trophy size={18} />
                {t.view}
              </a>
              {!online && (
                <span className="practice">
                  <ShieldCheck size={17} />
                  {t.local}
                </span>
              )}
            </div>
            {board.length > 1 && board[1].rank > 1 && (
              <a href="#rankings" className="leader">
                <Flag code={board[0].country} />
                {t.leader} · {country(board[0].country, t.locale)}{" "}
                <b>{board[0].score.toLocaleString(t.locale)} ms</b>
              </a>
            )}
          </div>
          <div className="art">
            <Image
              src="/wsb/orbit.webp"
              alt=""
              width={1160}
              height={994}
              unoptimized
              preload
            />
            {["BR", "JP", "DE", "US", "IN"].map((c) => (
              <button
                key={c}
                title={country(c, t.locale)}
                aria-label={t.represent + " " + country(c, t.locale)}
                aria-pressed={code === c}
                onClick={() => choose(c)}
              >
                <Flag code={c} />
              </button>
            ))}
          </div>
          <div className="flags">
            {favorites.map((c) => (
              <button
                className="flagBtn"
                key={c}
                aria-pressed={c === code}
                aria-label={country(c, t.locale)}
                title={country(c, t.locale)}
                onClick={() => choose(c)}
              >
                <Flag code={c} />
              </button>
            ))}
            <button
              className="circle"
              aria-label={t.change}
              onClick={() => setPicker("select")}
            >
              <Plus />
            </button>
          </div>
        </section>
      )}
      {picker && (
        <Picker
          t={t}
          selected={code}
          onPick={choose}
          onClose={() => setPicker(null)}
        />
      )}
      {active && (
        <section className="arena shell">
          <div className="row">
            <div className="rep">
              <Flag code={code} />
              {name}
            </div>
            <b>
              {t.round} {times.length + (stage === "ROUND_RESULT" ? 0 : 1)}{" "}
              {t.of} 5
            </b>
          </div>
          <div className="track">
            {[0, 1, 2, 3, 4].map((n) => (
              <span
                className={
                  n < times.length
                    ? "filled"
                    : n === times.length && stage !== "ROUND_RESULT"
                      ? "current"
                      : ""
                }
                key={n}
              >
                {times[n] ? times[n] + " ms" : " "}
              </span>
            ))}
          </div>
          {inRound ? (
            <button
              className="surface"
              ref={surface}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0) return;
                e.preventDefault();
                device.current = e.pointerType === "mouse" ? "mouse" : "touch";
                game.press(e.timeStamp);
              }}
              onClick={(e) => {
                if (e.detail === 0) game.press(e.timeStamp);
              }}
            >
              <span aria-live="assertive">
                {stage === "GO" ? (
                  <>
                    <Zap fill="currentColor" />
                    <b>{t.go}</b>
                    {t.goHint}
                  </>
                ) : stage === "WAITING" ? (
                  <>
                    <Hand />
                    <b>{t.wait}</b>
                    {t.waitHint}
                  </>
                ) : (
                  <>
                    <Timer />
                    <b>{t.ready}</b>
                    {t.prepare}
                  </>
                )}
              </span>
            </button>
          ) : (
            <div className="surface">
              <span role="status">
                {stage === "FALSE_START" ? (
                  <>
                    <CircleAlert />
                    <b>{t.early}</b>
                    {t.earlyHint}
                  </>
                ) : stage === "INTERRUPTED" ? (
                  <>
                    <CirclePause />
                    <b>{t.pause}</b>
                    {t.interrupted}
                  </>
                ) : (
                  <>
                    <Timer />
                    <b>
                      {last} <small>ms</small>
                    </b>
                    {t.recorded}
                  </>
                )}
              </span>
              <button
                className="primary"
                ref={advance}
                onClick={() => game.start()}
              >
                {stage === "ROUND_RESULT" ? t.next : t.retry}
                <ArrowRight />
              </button>
            </div>
          )}
          <p className="privacy">{online ? t.privacyOnline : t.privacy}</p>
        </section>
      )}
      {complete && (
        <Results
          t={t}
          runs={runs}
          upload={upload}
          target={challenge?.median}
          replay={() => start(code)}
          back={reset}
        />
      )}
      {unavailable && (
        <p role="alert" className="privacy">
          {t.memory}
        </p>
      )}
      {!active && (
        <div className="lower shell">
          <div className="stats">
            <Rankings
              key={runs.length + "-" + (runs[0]?.at ?? 0)}
              t={t}
              runs={runs}
              selected={code}
              pick={() => setPicker("start")}
            />
            <section id="best">
              <h2>
                <Timer />
                {t.personal}
              </h2>
              {personal ? (
                <>
                  <strong>
                    {personal} <span className="unit">ms</span>
                  </strong>
                  <h3>{t.history}</h3>
                  {runs.slice(0, 5).map((run) => (
                    <div className="row recent" key={run.at}>
                      <Flag code={run.country} />
                      {country(run.country, t.locale)}
                      <b>{median(run.times)} ms</b>
                    </div>
                  ))}
                  <button
                    disabled={complete}
                    hidden={complete}
                    className="textlink"
                    onClick={() => {
                      if (confirm(t.confirm)) persist({ ...memory, runs: [] });
                    }}
                  >
                    {t.clear}
                  </button>
                </>
              ) : (
                <p>{t.bestEmpty}</p>
              )}
              <button className="textlink" onClick={() => start(code)}>
                <RotateCcw size={17} />
                {runs.length ? t.replay : t.start}
              </button>
            </section>
          </div>
          <section id="how">
            <h2>{t.instructions}</h2>
            <div className="steps">
              {t.steps.map(([title, text], i) => {
                const Icon = stepIcons[i];
                return (
                  <div key={title}>
                    <Icon />
                    <div>
                      <h3>{title}</h3>
                      <p>{text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="friend">
            <Share2 />
            <div>
              <h2>{t.challenge}</h2>
              <p>{t.shareHint}</p>
            </div>
            <a className="outline" href="#play" onClick={reset}>
              {t.play}
              <ArrowRight size={18} />
            </a>
          </section>
          <section className="faq">
            <h2>{t.faq}</h2>
            {t.questions.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <ChevronDown />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </section>
          <footer>
            <span>{t.tagline}</span>
            <Link href="/" prefetch={false}>
              AgileToolHub
            </Link>
            <a href="/wsb/credits.txt">{t.credits}</a>
          </footer>
        </div>
      )}
    </div>
  );
}
