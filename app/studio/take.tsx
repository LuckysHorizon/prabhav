"use client";

import { useEffect, useRef, useState } from "react";
import { languages, type Take } from "../../lib/types.ts";
import { SaveFace, useSaved } from "../editor/tick.tsx";
import { Icon } from "./icons.tsx";
import { takeOver } from "./record.ts";
import { getSound, type Voice } from "./sound.ts";
import { explain } from "./stream.ts";

const feelings = {
  calm: "calm", cold: "cold", warm: "warm", joyful: "joyful", sad: "sad", angry: "angry",
  afraid: "afraid", unsure: "unsure", whisper: "whispered", shout: "shouted",
};
const techniqueNames = {
  wordplay: "Wordplay", reversal: "Reversal", understatement: "Understatement", politeness: "Dangerous politeness",
  counting: "Counting", image: "One image", silence: "Left unsaid", confession: "Confession",
};

/** `ready` makes the sound before Play is pressed. Everything else waits for a press, so no voice is paid for unheard. */
export function TakeView({ take, voice, ready = false, onPlay, children }: {
  take: Take; voice: Voice; ready?: boolean; onPlay?: () => void; children?: React.ReactNode;
}) {
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const [beat, setBeat] = useState(-1);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [saved, mark] = useSaved();
  const audio = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);

  useEffect(() => {
    if (ready) getSound(take, voice).catch(() => {});
    // Changing the voice doesn't make a new sound until Play is pressed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  useEffect(() => () => { turn.current++; audio.current?.pause(); }, []);

  const stop = useRef(() => {
    turn.current++;
    audio.current?.pause();
    audio.current = null;
    setState("idle");
    setBeat(-1);
  }).current;
  useEffect(() => stop, [voice.key, stop]);

  async function play(fresh = false) {
    if (fresh) stop();
    takeOver(stop);
    const mine = ++turn.current;
    setError("");
    setState("loading");
    try {
      const sound = await getSound(take, voice, fresh);
      if (mine !== turn.current) return;
      const player = new Audio(sound.url);
      audio.current = player;
      const follow = () => {
        if (mine !== turn.current) return;
        setBeat(sound.times.findLastIndex((t) => t <= player.currentTime + 0.05));
        requestAnimationFrame(follow);
      };
      player.onended = () => { if (mine === turn.current) stop(); };
      await player.play();
      if (mine !== turn.current) { player.pause(); return; }
      setState("playing");
      follow();
      onPlay?.();
    } catch (problem) {
      if (mine !== turn.current) return;
      stop();
      setError(problem instanceof Error && problem.name === "NotAllowedError" ? "Your browser paused the sound. Press Play again." : explain(problem));
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText([take.text, take.meaning].filter(Boolean).join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Copying isn't allowed here. Select the line and copy it instead.");
    }
  }

  /** Our own voices only. A recording in someone's lent voice stays in this page. */
  async function download() {
    setError("");
    try {
      const sound = await getSound(take, voice);
      Object.assign(document.createElement("a"), { href: sound.url, download: `${take.text.split(/\s+/).slice(0, 5).join(" ").replace(/[\\/:*?"<>|.]+/g, "")} (AI voice).${sound.blob.type.includes("mpeg") ? "mp3" : "wav"}` }).click();
      mark();
    } catch (problem) { setError(explain(problem)); }
  }

  const active = state !== "idle";
  const summary = [...new Set(take.beats.map((b) => feelings[b.emotion]))].join(", then ");
  return (
    <article className="take" data-playing={state === "playing" || undefined}>
      <h3>{techniqueNames[take.technique]}, <span>{summary}</span></h3>
      <p className="line" lang={languages[take.language].html}>
        {take.beats.map((b, i) => (
          <span key={i} className="beat" data-emotion={b.emotion} data-now={beat === i || undefined}>{b.text}{" "}</span>
        ))}
      </p>
      {take.language !== "en-IN" && take.meaning && <p className="meaning">{take.meaning}</p>}
      <p className="direction"><span>Director&rsquo;s note:</span> {take.note}</p>
      <div className="controls">
        <button type="button" className="button play" onClick={() => (active ? stop() : play())}>
          <Icon name={active ? "stop" : "play"} solid />
          {state === "loading" ? "Getting ready…" : state === "playing" ? "Stop" : "Play"}
          <span className="hidden"> this take</span>
        </button>
        <button type="button" className="tool" aria-disabled={state === "loading"} onClick={() => { if (state !== "loading") play(true); }}>Another take</button>
        <button type="button" className="tool" onClick={copy}>{copied ? "Copied" : "Copy line"}</button>
        {!voice.actor && <button type="button" className="tool" onClick={download}><SaveFace saved={saved}>Download sound</SaveFace></button>}
        {children}
      </div>
      {error && <p className="problem" role="alert">{error}</p>}
    </article>
  );
}
