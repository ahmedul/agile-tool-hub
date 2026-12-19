import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy as Clipboard,
  Download,
  Share2,
  RotateCcw,
  Trophy,
} from "lucide-react";
import type { Copy } from "../copy/strings";
import { best, median, standings, type Run } from "../game/reflex";
import { country, path } from "../lib/countries";
import { Flag } from "./Picker";

export function Results({
  t,
  runs,
  replay,
  back,
}: {
  t: Copy;
  runs: Run[];
  replay: () => void;
  back: () => void;
}) {
  const [format, setFormat] = useState(0);
  const [status, setStatus] = useState("");
  const [sharing, setSharing] = useState(false);
  const run = runs[0],
    score = median(run.times);
  const prev = runs[1] && median(runs[1].times);
  const record = best(runs);
  const newBest = score < (best(runs.slice(1)) ?? Infinity);
  const board = standings(runs);
  const rank = board.find((row) => row.country === run.country)?.rank;
  const name = country(run.country, t.locale);
  const message =
    t.scored + " " + score + " ms " + t.for + " " + name + ". " + t.beat;
  const url = location.origin + path(t.locale);
  const challenge = message + " " + url;
  const link = encodeURIComponent(url),
    full = encodeURIComponent(challenge);
  async function share() {
    setSharing(!sharing);
    if (sharing) return;
    if (!navigator.share) return;
    try {
      await navigator.share({ text: message, url });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        setStatus("manual");
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(challenge);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }
  async function download() {
    setStatus("working");
    try {
      const { makeCard } = await import("../lib/card");
      const blob = await makeCard(
        t,
        run,
        format,
        board.length > 1 ? rank : undefined,
      );
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "reflex-" + run.country + "-" + score + "ms.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      setStatus("");
    } catch {
      setStatus("failed");
    }
  }
  return (
    <section className="results shell">
      <button className="textlink" onClick={back}>
        <ArrowLeft size={17} />
        {t.change}
      </button>
      <div className="resultBox">
        <div className="revealArt" aria-hidden="true" />
        <p className="kicker">{t.score}</p>
        <h1 className="score" aria-live="polite">
          {score} <span>ms</span>
        </h1>
        <p className="rep">
          <Flag code={run.country} />
          {t.represent} {name}
        </p>
        {board.length > 1 && (
          <a href="#rankings" className="myRank">
            #{rank} {t.localRank}
          </a>
        )}
        {newBest && (
          <p className="prize">
            <Trophy size={18} />
            {t.newBest}
          </p>
        )}
        {prev && (
          <p>
            {score === prev
              ? t.same
              : (score < prev ? t.faster : t.slower) +
                " " +
                Math.abs(score - prev) +
                " ms"}
          </p>
        )}
        <div className="times" aria-label={t.breakdown}>
          {run.times.map((time, i) => (
            <span key={i} className={time === score ? "median" : ""}>
              <small>0{i + 1}</small>
              {time} ms
            </span>
          ))}
        </div>
        <div className="metrics">
          <p>
            {t.fastest} <b>{Math.min(...run.times)} ms</b>
          </p>
          <p>
            {t.personal} <b>{record} ms</b>
          </p>
        </div>
        <div className="actions">
          <button className="primary" onClick={share} aria-expanded={sharing}>
            <Share2 />
            {t.challenge}
          </button>
          <button className="outline" onClick={replay}>
            <RotateCcw />
            {t.replay}
          </button>
        </div>
        {sharing && (
          <section className="share">
            <b>{t.share}</b>
            <p>{message}</p>
            <button className="textlink" onClick={copy}>
              {status === "copied" ? <Check /> : <Clipboard />}
              {status === "copied" ? t.copied : t.copy}
            </button>
            {status === "manual" && (
              <textarea
                readOnly
                value={challenge}
                aria-label={t.manual}
                onFocus={(e) => e.target.select()}
              />
            )}
            <div className="social">
              {[
                ["WhatsApp", "https://wa.me/?text=" + full],
                ["X", "https://twitter.com/intent/tweet?text=" + full],
                [
                  "Facebook",
                  "https://www.facebook.com/sharer/sharer.php?u=" + link,
                ],
                [
                  "LinkedIn",
                  "https://www.linkedin.com/sharing/share-offsite/?url=" + link,
                ],
              ].map(([label, href]) => (
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  key={label}
                  href={href}
                >
                  {label}
                </a>
              ))}
            </div>
          </section>
        )}
        <div className="export">
          <select
            value={format}
            aria-label={t.format}
            onChange={(e) => setFormat(Number(e.target.value))}
          >
            {[t.landscape, t.square, t.story].map((s, i) => (
              <option value={i} key={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            className="textlink"
            onClick={download}
            disabled={status === "working"}
          >
            <Download size={18} />
            {status === "working" ? t.working : t.download}
          </button>
        </div>
        {status === "failed" && <p role="alert">{t.failed}</p>}
        <small>{t.privacy}</small>
      </div>
      <a className="textlink" href="#rankings">
        <Trophy size={18} />
        {t.view}
      </a>
    </section>
  );
}
