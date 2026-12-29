"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { SiriWave } from "../show/waves.tsx";
import { Icon } from "./icons.tsx";
import { clock, useRecorder } from "./record.ts";
import { explain } from "./stream.ts";

/** The last few seconds of the voice as bars, newest on the right. Says so when nothing is heard for a while. */
function Wave({ loud }: { loud: RefObject<number> }) {
  const [lost, setLost] = useState(false);
  useEffect(() => {
    let heard = performance.now();
    const id = setInterval(() => { const now = performance.now(); if (loud.current > 0.06) heard = now; setLost(now - heard > 4000); }, 60);
    return () => clearInterval(id);
  }, [loud]);
  return <><SiriWave level={() => loud.current} /><span className="wave-note" role="status">{lost ? "We can’t hear you. Check your microphone." : ""}</span></>;
}

type Props = {
  label: string; limit?: number;
  /** One sentence on a line. */
  script?: boolean;
  /** Words to spell right. */
  names?: string[];
  /** `heard` is every word they said, before it was tidied. */
  onText: (text: string, heard: string) => void;
};

/** Speak instead of typing. Gives back what was meant, without the "um"s and false starts, in whatever mix of languages was spoken. */
export function Speak({ label, limit = 120, script = false, names = [], onText }: Props) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [again, setAgain] = useState<Blob | null>(null);
  const open = useRef<HTMLButtonElement>(null), done = useRef<HTMLButtonElement>(null), was = useRef(false);

  async function send(body: Blob) {
    setBusy(true); setError(""); setAgain(null);
    try {
      const response = await fetch("/api/listen", { method: "POST", headers: { "Content-Type": "audio/wav", ...script ? { "X-Script": "1" } : {}, ...names.length ? { "X-Names": encodeURIComponent(names.join(", ")) } : {} }, body });
      const reply = await response.json().catch(() => null);
      if (!response.ok || !reply?.text) {
        // Nothing was heard, so sending the same recording again wouldn't help.
        if (response.status !== 422 && response.status !== 400) setAgain(body);
        setError(reply?.error ?? "We couldn't write that down. Try again.");
        return;
      }
      onText(reply.text, reply.heard ?? reply.text);
    } catch (problem) {
      setAgain(body);
      setError(explain(problem));
    } finally {
      setBusy(false);
    }
  }
  const recorder = useRecorder({ hz: 16000, limit, onDone: send }), on = recorder.recording, left = limit - recorder.seconds;

  // The buttons change places, so the keyboard follows them.
  useEffect(() => {
    if (on) done.current?.focus({ preventScroll: true });
    else if (was.current && (!document.activeElement || document.activeElement === document.body)) open.current?.focus({ preventScroll: true });
    was.current = on;
  }, [on]);

  const problem = error || recorder.error;
  return (
    <div className="speak" data-on={on || undefined} onKeyDown={(e) => { if (on && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); recorder.cancel(); } }}>
      {on ? (
        <div className="speaking" role="group" aria-label="Recording">
          <button type="button" className="speak-end" onClick={recorder.cancel} aria-label="Cancel the recording"><Icon name="close" /></button>
          <Wave loud={recorder.loud} />
          <span className="clock" data-late={left <= 10 || undefined}><span className="hidden">Recorded </span>{left <= 10 ? `${left} s left` : clock(recorder.seconds)}</span>
          <button ref={done} type="button" className="speak-end" data-done onClick={recorder.stop}><Icon name="done" />Done</button>
        </div>
      ) : (
        <button ref={open} type="button" className="tool" aria-disabled={busy || recorder.starting} onClick={() => { if (busy || recorder.starting) return; setError(""); setAgain(null); recorder.start(); }}>
          <Icon name="mic" />{busy ? "Writing it down…" : recorder.starting ? "Starting…" : label}
        </button>
      )}
      <span className="hidden" role="status">{on ? "Recording. Press Done when you've finished, or Escape to cancel." : busy ? "Writing it down" : ""}</span>
      {problem && <p className="problem" role="alert">{problem}{again && <> <button type="button" className="tool" onClick={() => send(again)}>Send it again</button></>}</p>}
    </div>
  );
}
