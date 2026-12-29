"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import * as e from "../../lib/editor.ts";
import { clock } from "../../lib/first.ts";
import { loadFonts, schedule, Stage, type Library } from "../editor/engine.ts";
import { loadPerson } from "../looks/person.ts";
import { styles } from "../looks/looks.ts";
import { Icon } from "../studio/icons.tsx";
import { quiet, takeOver } from "../studio/record.ts";

export type PlayerHandle = { seek: (at: number) => void; pause: () => void };

/** Moments of the video, each where it happens, behind the line you move along. Drawn again only when the shots change. */
function Reel({ project, library }: { project: e.Project; library: Library }) {
  const strip = useRef<HTMLCanvasElement>(null), latest = useRef(project), shots = JSON.stringify([project.clips, project.shape]);
  latest.current = project;
  useEffect(() => {
    let gone = false;
    const wait = setTimeout(async () => {
      const c = strip.current, ink = c?.getContext("2d"), p = { ...latest.current, texts: [] }, [w, h] = e.sizes[p.shape], one = document.createElement("canvas"), stage = new Stage(library), count = 14, long = e.duration(p);
      if (!c || !ink) return;
      c.width = 840; c.height = 96; one.width = Math.round((w / Math.min(w, h)) * 180); one.height = Math.round((h / Math.min(w, h)) * 180);
      try {
        for (let i = 0; i < count && !gone; i++) {
          await stage.draw(one, p, ((i + 0.5) / count) * long);
          const wide = c.width / count, scale = Math.max(wide / one.width, c.height / one.height), sw = wide / scale, sh = c.height / scale;
          if (!gone) ink.drawImage(one, (one.width - sw) / 2, (one.height - sh) * 0.4, sw, sh, i * wide, 0, wide, c.height);
        }
      } catch (error) { console.warn(error); } finally { stage.close(); }
    }, 600);
    return () => { gone = true; clearTimeout(wait); };
  }, [shots, library]);
  return <canvas ref={strip} aria-hidden="true" />;
}

/** The video as it is now, drawn by the same code that saves it. One button, and a line to move along. */
export function Player({ project, library, busy, ref }: { project: e.Project; library: Library; busy: string; ref: Ref<PlayerHandle> }) {
  const screen = useRef<HTMLCanvasElement>(null), stage = useRef<Stage | null>(null), sound = useRef<AudioContext | null>(null), run = useRef<{ stop: () => void } | null>(null);
  const at = useRef(0), latest = useRef(project), painting = useRef(false), again = useRef(false), gone = useRef(false);
  const [playing, setPlaying] = useState(false), [now, setNow] = useState(0), long = e.duration(project);
  const reel = useRef<HTMLDivElement>(null), held = useRef(false);
  latest.current = project;
  // The line is moved straight from the video's own clock on every frame, not from the once-in-a-while state.
  const mark = useCallback(() => { const end = e.duration(latest.current); reel.current?.style.setProperty("--part", `${end ? (Math.min(at.current, end) / end) * 100 : 0}%`); }, []);

  // Standing at the very start it shows a moment just after, when the title has arrived.
  const paint = useCallback(async () => {
    if (painting.current) { again.current = true; return; }
    painting.current = true;
    try {
      do {
        again.current = false;
        const c = screen.current, p = latest.current, [w, h] = e.sizes[p.shape], scale = 720 / Math.min(w, h);
        if (!c || gone.current) return;
        if (c.width !== Math.round(w * scale) || c.height !== Math.round(h * scale)) { c.width = Math.round(w * scale); c.height = Math.round(h * scale); }
        await (stage.current ??= new Stage(library)).draw(c, p, at.current || (run.current ? 0 : Math.min(0.7, e.duration(p) / 2)));
      } while (again.current && !gone.current);
    } catch (error) { console.error(error); } finally { painting.current = false; }
  }, [library]);

  const pause = useCallback(() => { run.current?.stop(); run.current = null; setPlaying(false); setNow(at.current); mark(); paint(); }, [paint, mark]);
  const seek = useCallback((to: number) => { run.current?.stop(); run.current = null; setPlaying(false); at.current = Math.min(Math.max(0, to), e.duration(latest.current)); setNow(at.current); mark(); paint(); }, [paint, mark]);
  const point = (event: React.PointerEvent) => { const box = reel.current!.getBoundingClientRect(); seek(((event.clientX - box.left) / box.width) * e.duration(latest.current)); };

  const play = useCallback(async () => {
    const end = e.duration(latest.current);
    if (!end) return;
    quiet();
    const context = sound.current ??= new AudioContext();
    await context.resume();
    await loadFonts(latest.current);
    if (gone.current) return;
    run.current?.stop();
    const from = at.current >= end - 0.05 ? 0 : at.current, begin = context.currentTime + 0.08, nodes = schedule(context, latest.current, library, from, begin);
    let frame = 0, shown = 0;
    const mine = { stop: () => { cancelAnimationFrame(frame); for (const n of nodes) { try { n.stop(); } catch { /* It had already ended. */ } n.disconnect(); } } };
    const tick = () => {
      const t = from + Math.max(0, context.currentTime - begin);
      if (t >= end) { at.current = end; pause(); return; }
      at.current = t; mark();
      if (Math.abs(t - shown) > 0.2) { shown = t; setNow(t); }
      paint();
      frame = requestAnimationFrame(tick);
    };
    run.current = mine;
    setPlaying(true);
    takeOver(() => { if (run.current === mine) pause(); });
    frame = requestAnimationFrame(tick);
  }, [library, paint, pause, mark]);

  useImperativeHandle(ref, () => ({ seek, pause }), [pause, seek]);
  useEffect(() => {
    stage.current?.keep(project);
    if (styles[project.look].behind) loadPerson();
    const end = e.duration(project);
    if (at.current > end) at.current = end;
    if (run.current) pause();
    setNow(at.current); mark();
    loadFonts(project).then(paint, paint);
  }, [project, paint, pause, mark]);
  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; run.current?.stop(); run.current = null; stage.current?.close(); stage.current = null; sound.current?.close(); sound.current = null; };
  }, []);
  useEffect(() => { if (busy && run.current) pause(); }, [busy, pause]);

  return (
    <div className="mk-player" data-shape={project.shape}>
      <div className="mk-screen">
        <canvas ref={screen} role="img" aria-label="Your video" onClick={() => { if (!busy) { if (playing) pause(); else play(); } }} />
        {!playing && !busy && <button type="button" className="mk-play" onClick={play} aria-label="Play your video"><Icon name="play" solid /></button>}
        {busy && <p className="mk-busy" role="status"><i aria-hidden="true" />{busy}</p>}
      </div>
      <div className="mk-line">
        <button type="button" className="mk-small" disabled={Boolean(busy)} onClick={() => playing ? pause() : play()} aria-label={playing ? "Pause" : "Play"}><Icon name={playing ? "pause" : "play"} solid /></button>
        <div ref={reel} className="mk-reel" data-off={busy ? "" : undefined} onPointerDown={(event) => { if (busy || event.button) return; held.current = true; event.currentTarget.setPointerCapture(event.pointerId); point(event); }} onPointerMove={(event) => { if (held.current) point(event); }} onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }}><Reel project={project} library={library} /><input type="range" min={0} max={Math.max(0.1, long)} step={0.1} value={Math.min(now, long)} disabled={Boolean(busy)} aria-label="Move through the video" aria-valuetext={`${clock(now)} of ${clock(long)}`} onChange={(event) => seek(Number(event.target.value))} /><b aria-hidden="true" /></div>
        <span className="mk-clock">{clock(now)} / {clock(long)}</span>
      </div>
    </div>
  );
}
