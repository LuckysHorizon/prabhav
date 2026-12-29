"use client";

import { Orb } from "./orb.tsx";
import { useEffect, useState } from "react";
import { languages, type Language } from "../../lib/types.ts";
import { Icon } from "./icons.tsx";
import { Pick, tongues } from "../pick.tsx";
import { clock, useRecorder } from "./record.ts";
import { explain } from "./stream.ts";

export type Actor = { clip: Blob; pass: string };

/** The start of one of our own recordings, as a sound file of its own. */
async function firstOf(recording: Blob, seconds: number) {
  const bytes = await recording.slice(0, 44 + seconds * 24000 * 2).arrayBuffer(), head = new DataView(bytes);
  head.setUint32(4, bytes.byteLength - 8, true);
  head.setUint32(40, bytes.byteLength - 44, true);
  return new Blob([bytes], { type: "audio/wav" });
}

/** The actor reads their permission aloud. That same recording becomes the voice, so nobody can be copied without it. */
export function ActorVoice({ start, use = "scene", onReady, onClose }: { start: Language; /** What the voice is lent for. The words read aloud say so, and the server holds it to that. */ use?: "scene" | "message"; onReady: (actor: Actor) => void; onClose: () => void }) {
  const limit = use === "message" ? 24 : 15;
  const [language, setLanguage] = useState(start);
  const [passage, setPassage] = useState<{ text: string; ticket: string } | null>(null);
  const [round, setRound] = useState(0);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setPassage(null);
    fetch(`/api/voice?language=${language}&use=${use}`)
      .then(async (r) => { const reply = await r.json(); if (!r.ok) throw new Error(reply.error); return reply; })
      .then((reply) => { if (current) setPassage(reply); }, (problem) => { if (current) setError(explain(problem)); });
    return () => { current = false; };
  }, [language, round, use]);

  const recorder = useRecorder({
    hz: 24000, limit, natural: true,
    onDone: async (clip) => {
      if (!passage) return;
      setChecking(true);
      try {
        const response = await fetch("/api/voice", { method: "POST", headers: { "Content-Type": "audio/wav", "X-Ticket": passage.ticket }, body: clip });
        const reply = await response.json().catch(() => null);
        if (!response.ok || !reply?.pass) throw new Error(reply?.error ?? "The voice couldn't be checked. Try once more.");
        // The server lends only the first 14 seconds of a longer recording, so that is all the page keeps.
        onReady({ clip: use === "message" ? await firstOf(clip, 14) : clip, pass: reply.pass });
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
      <h3 id="actor-title">{use === "message" ? "Read this in your own voice" : "Lend your voice in about 10 seconds"}</h3>
      <p>{use === "message" ? "Read it in the mood of your message. A copied voice keeps the feeling it was recorded in: smile for good news, go softly for sad news. Only you can lend your voice, by reading it yourself." : <>Read this aloud the way you want the lines to feel. The copy picks up your mood as well as your sound. An actor can lend their voice here too, by reading it themselves.</>}</p>
      <blockquote lang={languages[language].html} aria-busy={!passage}>{passage?.text ?? "Getting the words…"}</blockquote>
      <div className="actor-controls">
        {live && <Orb loud={recorder.loud} size={52} />}
        <button type="button" data-person className="button" aria-disabled={checking || !passage} onClick={() => {
          if (checking || !passage) return;
          setError("");
          if (live) recorder.stop(); else recorder.start();
        }}>
          <Icon name={live ? "stop" : "mic"} solid={live} />
          {checking ? "Listening back…" : live ? "Finish" : "Record"}
        </button>
        {live
          ? <span className="time"><progress max={limit} value={recorder.seconds} aria-label="Recording time" />{clock(recorder.seconds)} of {clock(limit)}</span>
          : <Pick label="Read in" value={language} options={tongues} disabled={checking} onChange={(code) => { setError(""); setLanguage(code); }} />}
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
