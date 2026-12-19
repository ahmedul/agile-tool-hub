import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy as Clipboard,
  Download,
  Share2,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { fill, type Copy } from "../copy/strings";
import { best, median, standings, type Run } from "../game/reflex";
import { country, path } from "../lib/countries";
import { sizes } from "../lib/card";
import { online, type Upload } from "../lib/online";
import { Flag } from "./Picker";

export function Results({
  t,
  runs,
  upload,
  target,
  replay,
  back,
}: {
  t: Copy;
  runs: Run[];
  upload: Upload | null;
  /** The friend's score when playing a challenge link. */
  target?: number;
  replay: () => void;
  back: () => void;
}) {
  const [format, setFormat] = useState(0);
  const [status, setStatus] = useState("");
  const [sharing, setSharing] = useState(false);
  const [card, setCard] = useState<{ blob: Blob; url: string; i: number }>();
  const run = runs[0],
    score = median(run.times);
  const shown = useSettle(score);
  const prev = runs[1] && median(runs[1].times);
  const record = best(runs);
  const newBest = score < (best(runs.slice(1)) ?? Infinity);
  const board = standings(runs);
  const rank = board.find((row) => row.country === run.country)?.rank;
  const name = country(run.country, t.locale);
  const message =
    t.scored + " " + score + " ms " + t.for + " " + name + ". " + t.beat;
  // Once the server has stored this game, share its own challenge link so a
  // friend sees the exact score to beat; until then share the game page.
  const url =
    location.origin +
    path(t.locale) +
    (upload?.state === "done" && upload.challenge
      ? "/challenge/" + upload.challenge
      : "");
  const challenge = message + " " + url;
  const link = encodeURIComponent(url),
    full = encodeURIComponent(challenge);
  const ranked = board.length > 1 ? rank : undefined;
  const fileName = "reflex-" + run.country + "-" + score + "ms.png";
  const latest = useRef("");
  // Render the selected card format once and reuse it for the preview,
  // the download and native file sharing. Keep the old preview until the
  // new one is ready so switching formats never flashes an empty frame.
  useEffect(() => {
    let gone = false;
    import("../lib/card")
      .then(({ makeCard }) => makeCard(t, run, format, ranked))
      .then((blob) => {
        if (gone) return;
        if (latest.current) URL.revokeObjectURL(latest.current);
        latest.current = URL.createObjectURL(blob);
        setCard({ blob, url: latest.current, i: format });
      })
      // A preview the player did not ask for must never raise an error. Hide
      // the frame instead; an explicit download still reports failures.
      .catch(() => !gone && setCard(undefined));
    return () => {
      gone = true;
    };
  }, [t, run, format, ranked]);
  useEffect(
    () => () => {
      if (latest.current) URL.revokeObjectURL(latest.current);
    },
    [],
  );
  async function share() {
    setSharing(!sharing);
    if (sharing) return;
    if (!navigator.share) return;
    const files =
      card?.i === format
        ? [new File([card.blob], fileName, { type: "image/png" })]
        : undefined;
    try {
      await navigator.share(
        files && navigator.canShare?.({ files })
          ? { files, text: challenge }
          : { text: message, url },
      );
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
      const blob =
        card?.i === format ? card.blob : await makeCard(t, run, format, ranked);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      setStatus("");
    } catch {
      setStatus("failed");
    }
  }
  return (
    <section className="results shell">
      <div className="resultBox">
        <div className="revealArt" aria-hidden="true" />
        <p className="kicker">{t.score}</p>
        <h1 className="score" aria-label={score + " ms"}>
          {shown} <span>ms</span>
        </h1>
        <p className="sr" role="status">
          {t.score}: {score} ms
        </p>
        {target !== undefined && (
          <p
            className="versus"
            data-result={
              score < target ? "won" : score > target ? "behind" : "tie"
            }
          >
            {fill(score < target ? t.won : score > target ? t.behind : t.tie, {
              ms: score === target ? score : Math.abs(score - target),
            })}
          </p>
        )}
        <p className="rep">
          <Flag code={run.country} />
          {t.represent} {name}
        </p>
        {upload && (
          <p
            className="upload"
            role="status"
            data-state={
              upload.state === "done" && upload.counted
                ? "counted"
                : upload.state
            }
          >
            {upload.state === "sending"
              ? t.sending
              : upload.state === "failed"
                ? t.unreachable
                : upload.counted
                  ? t.counted + " " + name + "."
                  : upload.eligible
                    ? t.practiceDaily
                    : t.practiceInvalid}
          </p>
        )}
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
        <p className="dare">
          {t.dare} {score} <span className="unit">ms</span>?
        </p>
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
          <div className="formats" role="group" aria-label={t.format}>
            {[t.landscape, t.square, t.story].map((s, i) => (
              <button
                key={s}
                aria-pressed={format === i}
                onClick={() => setFormat(i)}
              >
                {s}
              </button>
            ))}
          </div>
          {card && (
            <button
              className="cardPreview"
              data-format={format}
              aria-hidden="true"
              tabIndex={-1}
              onClick={download}
              disabled={status === "working"}
            >
              {/* A local blob preview of the generated card; next/image adds nothing here. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={card.url}
                alt=""
                width={sizes[card.i][0]}
                height={sizes[card.i][1]}
              />
            </button>
          )}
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
        <small>{online ? t.privacyOnline : t.privacy}</small>
      </div>
      <div className="after">
        <button className="textlink" onClick={back}>
          <ArrowLeft size={17} />
          {t.change}
        </button>
        <a className="textlink" href="#rankings">
          <Trophy size={18} />
          {t.view}
        </a>
      </div>
    </section>
  );
}

// Let the median settle from a slower time onto the real score, so the reveal
// feels like a stopwatch landing. The final value is always the real score and
// reduced motion skips straight to it.
function useSettle(target: number) {
  const [value, setValue] = useState(() => target + Math.max(150, target));
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const from = target + Math.max(150, target);
    const start = performance.now();
    let id = 0;
    const tick = (now: number) => {
      const p = reduced ? 1 : Math.min(1, (now - start) / 650);
      setValue(Math.round(from + (target - from) * (1 - (1 - p) ** 3)));
      if (p < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [target]);
  return value;
}
