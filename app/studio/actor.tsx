"use client";

import { useEffect, useState } from "react";
import { languageCodes, languages, type Language } from "../../lib/types.ts";
import { Icon } from "./icons.tsx";
import { clock, useRecorder } from "./record.ts";
import { explain } from "./stream.ts";

export type Actor = { clip: Blob; pass: string };
const limit = 15;

/** The actor reads their permission aloud. That same recording becomes the voice, so nobody can be copied without it. */
export function ActorVoice({ start, onReady, onClose }: { start: Language; onReady: (actor: Actor) => void; onClose: () => void }) {
  const [language, setLanguage] = useState(start);
  const [passage, setPassage] = useState<{ text: string; ticket: string } | null>(null);
  const [round, setRound] = useState(0);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setPassage(null);
    fetch(`/api/voice?language=${language}`)
      .then(async (r) => { const reply = await r.json(); if (!r.ok) throw new Error(reply.error); return reply; })
      .then((reply) => { if (current) setPassage(reply); }, (problem) => { if (current) setError(explain(problem)); });
    return () => { current = false; };
  }, [language, round]);

  const recorder = useRecorder({
    hz: 24000, limit, natural: true,
    onDone: async (clip) => {
      if (!passage) return;
      setChecking(true);
      try {
        const response = await fetch("/api/voice", { method: "POST", headers: { "Content-Type": "audio/wav", "X-Ticket": passage.ticket }, body: clip });
        const reply = await response.json().catch(() => null);
        if (!response.ok || !reply?.pass) throw new Error(reply?.error ?? "The voice couldn't be checked. Try once more.");
        onReady({ clip, pass: reply.pass });
      } catch (problem) {
        setError(explain(problem));
        if (expired(problem)) setRound((n) => n + 1);
        setChecking(false);
      }
    },
  });
  const live = recorder.recording;
  const problem = error || recorder.error;

  return (
    <div className="actor" role="group" aria-labelledby="actor-title">
      <h3 id="actor-title">Lend your voice in about 10 seconds</h3>
      <p>Read this aloud the way you want the lines to feel. The copy picks up your mood as well as your sound. An actor can lend their voice here too, by reading it themselves.</p>
      <blockquote lang={languages[language].html} aria-busy={!passage}>{passage?.text ?? "Getting the words…"}</blockquote>
      <div className="actor-controls">
        <button type="button" className="button" aria-disabled={checking || !passage} onClick={() => {
          if (checking || !passage) return;
          setError("");
          if (live) recorder.stop(); else recorder.start();
        }}>
          <Icon name={live ? "stop" : "mic"} solid={live} />
          {checking ? "Listening back…" : live ? "Finish" : "Record"}
        </button>
        {live
          ? <span className="time"><progress max={limit} value={recorder.seconds} aria-label="Recording time" />{clock(recorder.seconds)} of {clock(limit)}</span>
          : <label className="pick">Read in
              <select value={language} disabled={checking} onChange={(e) => { setError(""); setLanguage(e.target.value as Language); }}>
                {languageCodes.map((c) => <option key={c} value={c}>{languages[c].name}</option>)}
              </select>
            </label>}
        {!live && !checking && <button type="button" className="tool" onClick={onClose}>Not now</button>}
      </div>
      <span className="hidden" role="status">{live ? "Recording" : checking ? "Checking the recording" : ""}</span>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <p className="small">Only the person whose voice it is can lend it, by reading this themselves. The recording is sent to Sarvam to check the words and to make each take. Prabhav doesn&rsquo;t store it, and this page forgets it when you close it.</p>
    </div>
  );
}

/** New words are needed only when the old ones ran out. */
const expired = (problem: unknown) => problem instanceof Error && problem.message.includes("Start again");
