"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { languages, type Take } from "../lib/types.ts";
import { ActorVoice } from "./studio/actor.tsx";
import { Icon } from "./studio/icons.tsx";
import { setMine, useMine } from "./studio/mine.ts";
import { quiet, takeOver } from "./studio/record.ts";
import { getSound } from "./studio/sound.ts";
import { explain } from "./studio/stream.ts";

/** Lend your voice, then hear yourself say our lines in other languages. */
export function OwnVoice({ takes }: { takes: Take[] }) {
  const mine = useMine();
  const [lending, setLending] = useState(false);
  const [playing, setPlaying] = useState("");
  const [making, setMaking] = useState("");
  const [error, setError] = useState("");
  const start = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // Only the line asked for last may start playing.
  const asked = useRef("");

  async function play(take: Take) {
    if (!mine || making === take.id) return;
    quiet();
    if (playing === take.id) return;
    asked.current = take.id;
    setError("");
    setMaking(take.id);
    try {
      const { url } = await getSound(take, { key: mine.key, actor: mine });
      if (asked.current !== take.id) return;
      const sound = new Audio(url);
      const stop = () => { sound.pause(); setPlaying((now) => now === take.id ? "" : now); };
      sound.onended = stop;
      takeOver(stop);
      await sound.play();
      setPlaying(take.id);
    } catch (problem) {
      if (asked.current === take.id) setError(explain(problem));
    } finally {
      setMaking((now) => now === take.id ? "" : now);
    }
  }

  return (
    <div className="studio inset">
      {!mine && !lending && <button type="button" ref={start} className="button" onClick={() => { quiet(); setLending(true); }}><Icon name="mic" />Record my voice</button>}
      {lending && <ActorVoice start="te-IN"
        onClose={() => { setLending(false); requestAnimationFrame(() => start.current?.focus()); }}
        onReady={(ready) => { setMine(ready); setLending(false); requestAnimationFrame(() => list.current?.querySelector("button")?.focus()); }} />}
      <p className="message" role="status">{mine && !lending ? "That’s your voice. Now hear yourself in four languages." : ""}</p>
      {mine && !lending && (
        <>
          <ul className="mine" ref={list}>
            {takes.map((take) => (
              <li key={take.id}>
                <div>
                  <p className="mine-line" lang={languages[take.language].html}>{take.text}</p>
                  {take.meaning && <p className="meaning">{take.meaning}</p>}
                </div>
                <button type="button" className="tool" data-live={playing === take.id || undefined} aria-disabled={making === take.id} onClick={() => play(take)}
                  aria-label={`${playing === take.id ? "Stop" : "Hear me"} in ${languages[take.language].name}`}>
                  <Icon name={playing === take.id ? "stop" : "play"} solid />
                  {making === take.id ? "Recording…" : playing === take.id ? "Stop" : "Hear me"}
                </button>
              </li>
            ))}
          </ul>
          {error && <p className="problem" role="alert">{error}</p>}
          <p className="mine-next">
            <Link className="button" href="/studio">Write a scene with it</Link>
            <Link className="button light" href="/shorts">Voice a Short with it</Link>
            <button type="button" className="tool" onClick={() => { quiet(); setMine(null); setError(""); requestAnimationFrame(() => start.current?.focus()); }}>Remove my voice</button>
          </p>
        </>
      )}
    </div>
  );
}
