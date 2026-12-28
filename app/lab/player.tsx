"use client";

import { useEffect, useRef, useState } from "react";
import { takeOver } from "../studio/record.ts";
import "./player.css";

export type Track = { url: string; from?: number; to: number; speed?: number };
export function Player({ tracks, onHeard, onStart }: { tracks: Track[]; onHeard?: (i: number) => void; onStart?: () => void }) {
  const active = useRef<HTMLAudioElement | null>(null);
  const [index, select] = useState(0), [playing, setPlaying] = useState(false), [position, seek] = useState(0), [error, fail] = useState(false);
  const stop = () => { active.current?.pause(); active.current = null; setPlaying(false); };
  useEffect(() => () => { active.current?.pause(); active.current = null; }, []);
  function play(i: number, at = position) {
    stop();
    onStart?.();
    takeOver(stop);
    select(i); fail(false);
    const track = tracks[i], start = track.from ?? 0, duration = track.to - start;
    const audio = active.current = new Audio(track.url);
    audio.playbackRate = track.speed ?? 1;
    audio.currentTime = start + (at >= 1 ? 0 : at) * duration;
    const finish = () => { if (active.current === audio) { stop(); seek(0); onHeard?.(i); } };
    audio.ontimeupdate = () => {
      if (active.current !== audio) return;
      if (audio.currentTime >= track.to) finish();
      else seek(Math.max(0, (audio.currentTime - start) / duration));
    };
    audio.onended = finish;
    setPlaying(true);
    audio.play().catch(() => { if (active.current === audio) { stop(); fail(true); } });
  }
  return <div className="ab-player">
    <div>{tracks.map((t, i) => <button key={i} type="button" aria-pressed={playing && index === i} onClick={() => playing && index === i ? stop() : play(i)}>
      {playing && index === i ? "Pause" : "Play"} {"AB"[i]} <small>{((t.to - (t.from ?? 0)) / (t.speed ?? 1)).toFixed(1)} s</small>
    </button>)}</div>
    <input type="range" aria-label="Listening position" aria-valuetext={`${Math.round(position * 100)}%`} min={0} max={1000} value={Math.round(position * 1000)} onChange={e => { const p = Number(e.target.value) / 1000; seek(p); if (playing && active.current) {
      const track = tracks[index], from = track.from ?? 0;
      active.current.currentTime = from + p * (track.to - from);
    } }} />
    <button type="button" onClick={() => { stop(); seek(0); }}>Back to start</button>
    {error && <p role="alert">Audio unavailable. Try playing again.</p>}
  </div>;
}
