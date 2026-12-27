"use client";

import { Orb } from "../studio/orb.tsx";
import { useEffect, useRef, useState } from "react";
import { languages, type Language } from "../../lib/types.ts";
import { Icon } from "../studio/icons.tsx";
import { clock, quiet, takeOver, useRecorder } from "../studio/record.ts";
import { explain } from "../studio/stream.ts";
import { send, speakerIn, startOf, type Own, type Part } from "./jobs.ts";
import { Choose, Tongues } from "./panels.tsx";

/** A voice that has been lent. `sure` is set once its owner has listened to it. */
export type Mine = Own & { sure: boolean };
const limit = 24, sample = 14;

/** Plays one sound at a time. Pressing it again stops it. */
function useSound() {
  const [on, setOn] = useState(""), stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);
  return { on, play: async (name: string, blob: Blob) => {
    quiet();
    if (on === name) return;
    const url = URL.createObjectURL(blob), sound = new Audio(url);
    const end = () => { sound.pause(); URL.revokeObjectURL(url); setOn((now) => now === name ? "" : now); };
    stop.current = end;
    sound.onended = end;
    takeOver(end);
    setOn(name);
    try { await sound.play(); } catch { end(); }
  } };
}

/**
 * Copies a voice only after its owner reads their permission aloud. For a voice from the video, the server also checks
 * that the reader is the person in the video. For a sample, the permission itself is what gets copied.
 */
export function Lend({ parts, clipOf, onReady, onSample, onClose }: { parts: Part[] | null; clipOf: (part: Part) => Promise<Blob>; onReady: (mine: Mine) => void; onSample: () => void; onClose: () => void }) {
  const [language, setLanguage] = useState<Language>("te-IN"), [passage, setPassage] = useState<{ text: string; ticket: string } | null>(null), [round, setRound] = useState(0);
  const [part, setPart] = useState(0), [checking, setChecking] = useState(false), [error, setError] = useState(""), [said, setSaid] = useState<Blob | null>(null), [ending, setEnding] = useState(false);
  const sound = useSound(), film = parts !== null, control = useRef<AbortController | null>(null);
  const chosen = parts?.[part];

  useEffect(() => () => control.current?.abort(), []);
  useEffect(() => {
    let current = true;
    setPassage(null); setSaid(null);
    fetch(`/api/voice?language=${language}&use=video`)
      .then(async (r) => { const reply = await r.json(); if (!r.ok) throw new Error(reply.error); return reply; })
      .then((reply) => { if (current) setPassage(reply); }, (problem) => { if (current) setError(explain(problem)); });
    return () => { current = false; };
  }, [language, round]);

  async function check(permission: Blob) {
    if (!passage) return;
    const mine = control.current = new AbortController();
    setSaid(permission); setChecking(true); setError("");
    try {
      const clip = chosen ? await clipOf(chosen) : await startOf(permission, sample), form = new FormData();
      if (chosen) { form.set("permission", permission, "permission.wav"); form.set("clip", clip, "clip.wav"); }
      const { pass } = await send<{ pass: string }>("/api/voice", { headers: { "X-Ticket": passage.ticket, ...chosen ? {} : { "Content-Type": "audio/wav" } }, body: chosen ? form : permission, signal: mine.signal });
      onReady({ key: crypto.randomUUID(), clip, pass, film, speaker: await speakerIn(clip), sure: false });
    } catch (problem) {
      if (mine.signal.aborted) return;
      setError(explain(problem));
      // A passage that wasn't read in full has to be read again. A part of the video that didn't fit can be swapped.
      if (problem instanceof Error && /passage|recording needs/.test(problem.message)) setSaid(null);
      // New words are needed only when the old ones ran out.
      if (problem instanceof Error && problem.message.includes("Start again")) setRound((n) => n + 1);
      setChecking(false);
    }
  }
  const recorder = useRecorder({ hz: 24000, limit, natural: true, onDone: (wav) => { setEnding(false); check(wav); } }), live = recorder.recording, problem = error || recorder.error;

  return (
    <>
      <h2 id="lend-title">{film ? "Copy your voice from this video" : "Read a sample of your voice"}</h2>
      {chosen && (
        <div className="ed-part">
          <p>We&rsquo;ll copy {clock(Math.floor(chosen.from))} to {clock(Math.floor(chosen.to))}, where you talk the most. Only you should be talking.</p>
          <div className="controls">
            <button type="button" className="tool" disabled={live || checking} onClick={async () => sound.play("part", await clipOf(chosen))}><Icon name={sound.on === "part" ? "stop" : "play"} solid />{sound.on === "part" ? "Stop" : "Hear it"}</button>
            {parts!.length > 1 && <button type="button" className="tool" disabled={live || checking} onClick={() => { quiet(); setPart((n) => (n + 1) % parts!.length); }}>Use another part</button>}
          </div>
        </div>
      )}
      <div className="ed-read">
        <p>{film ? "Read this aloud, so we know it's you." : "Read this aloud, the way you talk in your videos. The copy picks up your mood too."}</p>
        <Tongues label="Read in" value={language} onChange={(l) => { if (!live && !checking) { setError(""); setLanguage(l || "te-IN"); } }} />
      </div>
      <blockquote lang={languages[language].html} aria-busy={!passage}>{passage?.text ?? "Getting the words…"}</blockquote>
      <div className="controls">{live && <Orb loud={recorder.loud} size={52} />}<button type="button" data-person className="button" disabled={checking || !passage || ending} onClick={() => {
        setError("");
        // People press Finish on the last word, so it keeps listening for a moment.
        if (live) { setEnding(true); setTimeout(recorder.stop, 450); } else recorder.start();
      }}>
        <Icon name={live ? "stop" : "mic"} solid={live} />{checking ? film ? "Checking it's you" : "Listening back" : live ? `Finish, ${clock(recorder.seconds)}` : "Record"}
      </button>
      {!live && !checking && <button type="button" className="tool" onClick={onClose}>Not now</button>}</div>
      {checking && <p className="aside">{film ? "This takes about 10 seconds." : "This takes a few seconds."}<span className="working" aria-hidden="true" /></p>}
      <span className="hidden" role="status">{live ? "Recording" : checking ? "Checking the recording" : ""}</span>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {problem && film && said && !live && <div className="controls"><button type="button" className="tool" onClick={() => check(said)}>Check this part again</button><button type="button" className="tool" onClick={onSample}>Read a sample instead</button></div>}
      <p className="aside">Only the person whose voice it is can lend it. The recordings go to Sarvam to check your words{film ? ", compare the voices" : ""} and speak your lines. Prabhav doesn&rsquo;t store them, and this page forgets your voice when you close it.</p>
    </>
  );
}

/** Its owner listens before the voice is used on anything. */
export function Confirm({ mine, hear, onSure, onAgain, onSpeaker }: { mine: Mine; hear: (language: Language) => Promise<Blob>; onSure: () => void; onAgain: () => void; onSpeaker: (speaker: "man" | "woman") => void }) {
  const [language, setLanguage] = useState<Language>("te-IN"), [making, setMaking] = useState(false), [heard, setHeard] = useState(false), [error, setError] = useState("");
  const sound = useSound();
  return (
    <>
      <h2 id="lend-title">Does this sound like you?</h2>
      <p>Hear your copied voice say hello. Try it in more than one language.</p>
      <div className="ed-pair">
        <Tongues label="Say hello in" value={language} onChange={(l) => setLanguage(l || "te-IN")} />
        <Choose label="You talk as" value={mine.speaker} options={[["woman", "Woman"], ["man", "Man"]]} onChange={onSpeaker} />
      </div>
      <p className="aside">Some languages change their words for a man or a woman.</p>
      <div className="controls"><button type="button" className={heard ? "button light" : "button"} disabled={making} onClick={async () => {
        if (sound.on) { quiet(); return; }
        setError(""); setMaking(true);
        try { const blob = await hear(language); setMaking(false); await sound.play("hello", blob); setHeard(true); }
        catch (problem) { setError(explain(problem)); } finally { setMaking(false); }
      }}><Icon name={sound.on ? "stop" : "play"} solid />{making ? "Making it" : sound.on ? "Stop" : "Hear my voice"}</button>
      <button type="button" data-person className={heard ? "button" : "button light"} disabled={!heard} onClick={() => { quiet(); onSure(); }}><Icon name="done" />Sounds like me</button>
      <button type="button" className="tool" onClick={() => { quiet(); onAgain(); }}>Copy it again</button></div>
      {error && <p className="problem" role="alert">{error}</p>}
    </>
  );
}
