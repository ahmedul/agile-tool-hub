"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  delay,
  initial,
  reflex,
  timed,
  transition,
  type Action,
} from "./reflex";

export function useReflex(onFinish: (times: number[]) => void, sound: boolean) {
  const [state, setState] = useState(initial);
  const current = useRef(initial);
  const timer = useRef(0);
  const frame = useRef(0);
  const shown = useRef(0);
  const lastPress = useRef(-Infinity);
  const audio = useRef<AudioContext | null>(null);
  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    cancelAnimationFrame(frame.current);
  }, []);
  const send = useCallback((action: Action) => {
    const next = transition(current.current, action);
    current.current = next;
    setState(next);
    return next;
  }, []);
  const interrupt = useCallback(() => {
    if (!timed(current.current.stage)) return;
    cancel();
    send({ type: "interrupt" });
  }, [cancel, send]);
  const start = useCallback(() => {
    if (timed(current.current.stage)) return;
    if (sound && !audio.current && window.AudioContext) {
      try {
        audio.current = new AudioContext();
      } catch {
        /* Optional feedback */
      }
    }
    cancel();
    send({ type: "start" });
    timer.current = window.setTimeout(() => {
      send({ type: "wait" });
      timer.current = window.setTimeout(() => {
        frame.current = requestAnimationFrame(() => {
          if (document.hidden || !document.hasFocus()) return interrupt();
          // Commit the visual cue inside this frame, before starting the clock.
          flushSync(() => send({ type: "go" }));
          shown.current = performance.now();
          timer.current = window.setTimeout(interrupt, reflex.timeout);
        });
      }, delay());
    }, 480);
  }, [send, cancel, interrupt, sound]);
  const press = useCallback(
    (stamp: number) => {
      const now = performance.now();
      const stage = current.current.stage;
      if (!timed(stage) || now - lastPress.current < 70) return;
      lastPress.current = now;
      if (document.hidden || !document.hasFocus()) return interrupt();
      cancel();
      // Reject a queued input that was generated before the visible cue.
      const elapsed =
        stamp > 0 && stamp < shown.current ? 0 : now - shown.current;
      const next = send({ type: "press", elapsed });
      if (next.stage === "COMPLETE") onFinish(next.times);
      if (sound && audio.current) {
        const ctx = audio.current;
        const tone = ctx.createOscillator(),
          gain = ctx.createGain();
        tone.frequency.value = next.stage === "FALSE_START" ? 145 : 740;
        gain.gain.setValueAtTime(0.055, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
        tone.connect(gain).connect(ctx.destination);
        tone.start();
        tone.stop(ctx.currentTime + 0.13);
      }
    },
    [cancel, interrupt, onFinish, send, sound],
  );
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.code !== "Space" && e.key !== "Enter") ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      if (timed(current.current.stage)) {
        if (e.target instanceof HTMLElement && e.target.closest(".wsbTop"))
          return;
        e.preventDefault();
        if (!e.repeat) press(e.timeStamp);
      } else if (e.repeat && current.current.stage !== "IDLE")
        e.preventDefault();
    }
    function hidden() {
      if (document.hidden) interrupt();
    }
    window.addEventListener("keydown", key);
    window.addEventListener("blur", interrupt);
    window.addEventListener("pagehide", interrupt);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("orientationchange", interrupt);
    screen.orientation?.addEventListener?.("change", interrupt);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", interrupt);
      window.removeEventListener("pagehide", interrupt);
      window.removeEventListener("orientationchange", interrupt);
      screen.orientation?.removeEventListener?.("change", interrupt);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [press, interrupt]);
  useEffect(
    () => () => {
      cancel();
      void audio.current?.close();
    },
    [cancel],
  );
  function reset() {
    cancel();
    send({ type: "reset" });
  }
  return { state, start, press, reset };
}
