"use client";

import { useState } from "react";
import { Icon } from "./icons.tsx";
import { clock, useRecorder } from "./record.ts";
import { explain } from "./stream.ts";

/** Speak instead of typing. Gives back the words, in whatever mix of languages was spoken. */
export function Speak({ label, limit = 120, onText }: { label: string; limit?: number; onText: (text: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const recorder = useRecorder({
    hz: 16000, limit,
    onDone: async (body) => {
      setBusy(true);
      try {
        const response = await fetch("/api/listen", { method: "POST", headers: { "Content-Type": "audio/wav" }, body });
        const reply = await response.json().catch(() => null);
        if (!response.ok || !reply?.text) throw new Error(reply?.error ?? "We couldn't write that down. Try again.");
        onText(reply.text);
      } catch (problem) {
        setError(explain(problem));
      } finally {
        setBusy(false);
      }
    },
  });
  const problem = error || recorder.error;
  return (
    <div className="speak">
      <button
        type="button" className="tool" data-live={recorder.recording || undefined} aria-disabled={busy}
        onClick={() => { if (busy) return; setError(""); if (recorder.recording) recorder.stop(); else recorder.start(); }}
      >
        <Icon name={recorder.recording ? "stop" : "mic"} solid={recorder.recording} />
        {busy ? "Writing it down…" : recorder.recording ? <>Finish<span aria-hidden="true" className="clock">{clock(recorder.seconds)}</span></> : label}
      </button>
      <span className="hidden" role="status">{recorder.recording ? "Recording. Press Finish when you're done." : busy ? "Writing it down" : ""}</span>
      {problem && <p className="problem" role="alert">{problem}</p>}
    </div>
  );
}
