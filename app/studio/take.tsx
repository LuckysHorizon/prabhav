"use client";

import { useEffect, useRef, useState } from "react";
import { languages, type Take } from "../../lib/types.ts";
import type { Actor } from "./actor.tsx";
import { Icon } from "./icons.tsx";
import { takeOver } from "./record.ts";
import { explain } from "./stream.ts";

const feelings = {
  cold: "cold", warm: "warm", joyful: "joyful", sad: "sad", angry: "angry",
  afraid: "afraid", unsure: "unsure", whisper: "whispered", shout: "shouted",
};
const techniqueNames = {
  wordplay: "Wordplay", reversal: "Reversal", understatement: "Understatement", politeness: "Dangerous politeness",
  counting: "Counting", image: "One image", silence: "Left unsaid", confession: "Confession",
};

export type Voice = { key: string; actor?: Actor };
type Sound = { url: string; times: number[] };

async function fetchSound(take: Take, voice: Voice): Promise<Sound> {
  let request: Promise<Response>;
  if (voice.actor) {
    const body = new FormData();
    body.set("take", JSON.stringify(take));
    body.set("pass", voice.actor.pass);
    body.set("clip", voice.actor.clip, "voice.wav");
    request = fetch("/api/voice/speak", { method: "POST", body });
  } else {
    request = fetch("/api/speak", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ take, voice: voice.key }),
    });
  }
  const response = await request;
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "This take couldn't be made. Try again.");
  return {
    url: URL.createObjectURL(await response.blob()),
    times: (response.headers.get("X-Beat-Times") ?? "0").split(",").map(Number),
  };
}

/** `ready` makes the sound before Play is pressed. Everything else waits for a press, so no voice is paid for unheard. */
export function TakeView({ take, voice, ready = false, onPlay }: { take: Take; voice: Voice; ready?: boolean; onPlay?: () => void }) {
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const [beat, setBeat] = useState(-1);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const cache = useRef(new Map<string, Promise<Sound>>());
  const audio = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);

  function load() {
    const known = cache.current.get(voice.key);
    if (known) return known;
    const made = fetchSound(take, voice);
    cache.current.set(voice.key, made);
    made.catch(() => cache.current.delete(voice.key)); // A failed take can be tried again.
    return made;
  }

  useEffect(() => {
    if (ready) load().catch(() => {});
    // Changing the voice doesn't make a new sound until Play is pressed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  useEffect(() => {
    const kept = cache.current;
    return () => {
      turn.current++;
      audio.current?.pause();
      for (const sound of kept.values()) sound.then((s) => URL.revokeObjectURL(s.url), () => {});
      kept.clear();
    };
  }, []);

  const stop = useRef(() => {
    turn.current++;
    audio.current?.pause();
    audio.current = null;
    setState("idle");
    setBeat(-1);
  }).current;
  useEffect(() => stop, [voice.key, stop]);

  async function play(fresh = false) {
    if (fresh) {
      stop();
      cache.current.get(voice.key)?.then((s) => URL.revokeObjectURL(s.url), () => {});
      cache.current.delete(voice.key);
    }
    takeOver(stop);
    const mine = ++turn.current;
    setError("");
    setState("loading");
    try {
      const sound = await load();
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
      </div>
      {error && <p className="problem" role="alert">{error}</p>}
    </article>
  );
}
