"use client";

import { memo, useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import * as e from "../../lib/editor.ts";
import { Icon, type IconName } from "../studio/icons.tsx";
import type { Library } from "./engine.ts";
import { peakStep, type Media } from "./media.ts";

type Commit = (next: e.Project, key?: string) => void;
type Props = {
  project: e.Project; library: Library; zoom: number; picked: string; scroller: RefObject<HTMLDivElement | null>;
  now: () => number; onSeek: (at: number) => void; onPick: (id: string) => void; onChange: Commit; onRemove: (id: string) => void;
  /** Whether things line up with each other as they are moved. */ snaps: boolean;
  onDrop: (media: string, at: number, kind: string) => void;
  /** Asked for on an item, or on empty space when `id` is empty. */ onMenu: (id: string, x: number, y: number) => void;
};
type Row = { name: string; kind: e.Track; items: { id: string; start: number; length: number }[] };
/** What a card from the media panel carries while it's dragged. */
export const mediaType = "application/x-prabhav-media";
const tracks: Record<e.Track, { name: string; icon: IconName; sound?: boolean }> = {
  title: { name: "Titles", icon: "title" }, caption: { name: "Captions", icon: "caption" }, layer: { name: "On top", icon: "layer" },
  clip: { name: "Video", icon: "film", sound: true }, voice: { name: "Voices", icon: "mic", sound: true }, music: { name: "Sound", icon: "music", sound: true },
};
/** How far the timeline's first moment sits from its left edge: past the track names, and a little space. */
export const startOf = (box: HTMLElement) => (box.querySelector<HTMLElement>(".ed-heads")?.offsetWidth ?? 0) + 12;

/** Things at the same time go on separate rows. */
function lanes<T extends { id: string; start: number; length: number }>(items: T[]): T[][] {
  const rows: T[][] = [];
  for (const item of [...items].sort((a, b) => a.start - b.start)) {
    const row = rows.find((r) => r.at(-1)!.start + r.at(-1)!.length <= item.start + 0.01);
    if (row) row.push(item); else rows.push([item]);
  }
  return rows;
}
const span = <T extends { id: string; start: number; from: number; to: number; speed: number }>(x: T) => ({ id: x.id, start: x.start, length: e.lengthOf(x) });

export function rowsOf(p: e.Project): Row[] {
  const starts = e.starts(p.clips), row = (kind: e.Track, items: Row["items"]) => lanes(items).map((r) => ({ name: tracks[kind].name, kind, items: r }));
  return [
    ...row("title", p.texts.filter((t) => t.role === "title")),
    ...row("caption", p.texts.filter((t) => t.role === "caption")),
    ...row("layer", p.layers.map(span)),
    { name: "Video", kind: "clip", items: p.clips.map((c, i) => ({ id: c.id, start: starts[i], length: e.lengthOf(c) })) },
    ...row("voice", p.sounds.filter((s) => s.role === "voice").map(span)),
    ...row("music", p.sounds.filter((s) => s.role === "music").map(span)),
  ];
}

/** The everyday tracks are always there, so it's clear where things will go. */
function shownRows(p: e.Project): Row[] {
  const rows = rowsOf(p);
  return (Object.keys(tracks) as e.Track[]).flatMap((kind) => {
    const mine = rows.filter((r) => r.kind === kind);
    return mine.length || kind === "title" || kind === "layer" ? mine : [{ name: tracks[kind].name, kind, items: [] }];
  });
}

const steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120];
const stamp = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}${s % 1 ? ".5" : ""}`;

export function Timeline({ project, library, zoom, picked, scroller, now, onSeek, onPick, onChange, onRemove, snaps, onDrop, onMenu }: Props) {
  const long = e.duration(project), rows = shownRows(project), step = steps.find((s) => s * zoom >= 68) ?? 300;
  const drag = useRef<{ id: string; base: e.Project; x: number; side: "body" | "start" | "end"; key: string; moved: boolean; to: number } | null>(null);
  const [ghost, setGhost] = useState<{ id: string; dx: number; mark: number } | null>(null);
  const [guide, setGuide] = useState(-1);
  const field = useRef<HTMLDivElement>(null);
  const timeAt = (x: number) => Math.max(0, (x - field.current!.getBoundingClientRect().left) / zoom);
  const room = (p: e.Project, id: string) => { const hit = e.find(p, id); return hit && hit.kind !== "text" ? library.get(hit.item.media)?.seconds || Infinity : Infinity; };

  /** Lines up with cuts, other items and the playhead when it's close. */
  function snap(base: e.Project, id: string, at: number) {
    if (!snaps) return at;
    const edges = [0, now(), ...rowsOf(base).flatMap((r) => r.items.filter((i) => i.id !== id).flatMap((i) => [i.start, i.start + i.length]))];
    const best = edges.reduce((a, b) => Math.abs(b - at) < Math.abs(a - at) ? b : a);
    return Math.abs(best - at) * zoom < 8 ? best : at;
  }

  function down(event: PointerEvent, id: string, side: "body" | "start" | "end") {
    if (event.button) return;
    event.stopPropagation();
    // A finger scrolls the timeline until something is picked, and then it moves that.
    const mine = event.pointerType === "mouse" || picked === id;
    onPick(id);
    if (!mine) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id, side, base: project, x: event.clientX, key: `drag${id}${event.timeStamp}`, moved: false, to: -1 };
  }
  function moveTo(event: PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = event.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 4) return;
    d.moved = true;
    const hit = e.find(d.base, d.id);
    if (!hit) return;
    if (d.side !== "body") {
      const edge = d.side === "start" ? hit.start : hit.start + hit.length;
      const want = edge + dx / zoom, to = snap(d.base, d.id, want);
      setGuide(to !== want ? to : -1);
      onChange(e.trim(d.base, d.id, d.side, to, room(d.base, d.id)), d.key);
      return;
    }
    if (hit.kind === "clip") {
      const rest = d.base.clips.filter((c) => c.id !== d.id), at = timeAt(event.clientX), begins = e.starts(d.base.clips);
      d.to = rest.filter((c) => { const n = d.base.clips.indexOf(c); return begins[n] + e.lengthOf(c) / 2 < at; }).length;
      const after = rest[d.to - 1], mark = after ? begins[d.base.clips.indexOf(after)] + e.lengthOf(after) : 0;
      setGhost({ id: d.id, dx, mark });
      return;
    }
    const want = Math.max(0, hit.start + dx / zoom), left = snap(d.base, d.id, want), right = snap(d.base, d.id, want + hit.length) - hit.length;
    setGuide(left !== want ? left : right !== want ? right + hit.length : -1);
    onChange(e.change(d.base, d.id, { start: e.round(Math.max(0, left !== want ? left : right)) }), d.key);
  }
  function up() {
    const d = drag.current;
    drag.current = null;
    setGhost(null);
    setGuide(-1);
    if (d?.moved && d.to >= 0 && d.base.clips.findIndex((c) => c.id === d.id) !== d.to) onChange(e.reorder(d.base, d.id, d.to));
  }

  function keys(event: KeyboardEvent, id: string) {
    const by = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0, hit = e.find(project, id);
    if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); event.stopPropagation(); onRemove(id); return; }
    if (!by || !hit) return;
    event.preventDefault();
    event.stopPropagation();
    if (hit.kind === "clip") onChange(e.reorder(project, id, Math.max(0, project.clips.findIndex((c) => c.id === id) + by)));
    else onChange(e.change(project, id, { start: e.round(Math.max(0, hit.start + by * (event.shiftKey ? 1 : 0.1))) }), `nudge${id}`);
  }

  const scrub = (event: PointerEvent) => onSeek(Math.min(long, timeAt(event.clientX)));
  const carries = (event: DragEvent) => event.dataTransfer.types.includes(mediaType);
  return (
    <div className="ed-scroll" ref={scroller}>
      <div className="ed-heads">
        <div className="ed-corner" />
        {rows.map((row, r) => {
          const { icon, sound, name } = tracks[row.kind], off = Boolean(project.off?.[row.kind]), first = rows.findIndex((x) => x.kind === row.kind) === r;
          return (
            <div key={`${row.kind}${r}`} className="ed-th" data-kind={row.kind} data-off={off || undefined}>
              {first && <><Icon name={icon} /><span>{name}</span><button type="button" className="ed-act" aria-pressed={off} aria-label={`${sound ? "Mute" : "Hide"} ${name === "On top" ? "what’s on top" : name.toLowerCase()}`} onClick={() => onChange(e.switchTrack(project, row.kind))}><Icon name={sound ? off ? "mute" : "sound" : off ? "hide" : "eye"} /></button></>}
            </div>
          );
        })}
      </div>
      <div className="ed-field" ref={field} style={{ width: `${long * zoom + 60}px`, ["--z" as string]: zoom, ["--tick" as string]: `${(step * zoom) / 5}px` }}
        onDragOver={(event) => { if (carries(event)) { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; setGuide(timeAt(event.clientX)); } }} onDragLeave={() => setGuide(-1)}
        onDrop={(event) => { if (!carries(event)) return; event.preventDefault(); event.stopPropagation(); setGuide(-1); onDrop(event.dataTransfer.getData(mediaType), timeAt(event.clientX), (event.target as HTMLElement).closest<HTMLElement>(".ed-row")?.dataset.kind ?? ""); }}
        onContextMenu={(event) => {
          const item = (event.target as HTMLElement).closest<HTMLElement>(".ed-item"), at = (item ?? event.currentTarget).getBoundingClientRect();
          event.preventDefault();
          drag.current = null; setGhost(null); setGuide(-1);
          onMenu(item?.dataset.id ?? "", event.clientX || at.left + 12, event.clientY || at.bottom);
        }}
        onPointerDown={(event) => { if (event.button) return; if (event.target === event.currentTarget || (event.target as HTMLElement).classList.contains("ed-row")) { onPick(""); scrub(event); } }}>
        <div className="ed-ruler" role="slider" tabIndex={0} aria-label="Playhead" aria-valuemin={0} aria-valuemax={Math.round(long * 10) / 10} aria-valuenow={Math.round(now() * 10) / 10} aria-valuetext={`${now().toFixed(1)} seconds`}
          onPointerDown={(event) => { if (event.button) return; event.currentTarget.setPointerCapture(event.pointerId); scrub(event); }}
          onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) scrub(event); }}
          onKeyDown={(event) => {
            const to = { ArrowLeft: now() - (event.shiftKey ? 1 : 1 / 30), ArrowRight: now() + (event.shiftKey ? 1 : 1 / 30), Home: 0, End: long }[event.key];
            if (to !== undefined) { event.preventDefault(); event.stopPropagation(); onSeek(Math.min(long, Math.max(0, to))); }
          }}>
          {Array.from({ length: Math.floor((long + 60 / zoom) / step) + 1 }, (_, i) => <span key={i} style={{ left: i * step * zoom }}>{stamp(i * step)}</span>)}
        </div>
        {!long && <p className="ed-lineup"><span>Clips, captions and voices line up here</span></p>}
        {rows.map((row, r) => (
          <ul key={`${row.kind}${r}`} className="ed-row" data-kind={row.kind} data-off={project.off?.[row.kind] || undefined} aria-label={row.name} aria-hidden={!row.items.length || undefined}>
            {row.items.map((item) => {
              const hit = e.find(project, item.id)!, media = hit.kind === "text" ? undefined : library.get(hit.item.media);
              const label = hit.kind === "text" ? hit.item.text : hit.kind === "sound" ? hit.item.said ?? media?.name ?? "Sound" : media?.name ?? "Clip";
              const keys_ = hit.kind === "sound" ? [] : hit.item.keys;
              return (
                <li key={item.id} className="ed-item" data-id={item.id} data-picked={picked === item.id || undefined} data-ghost={ghost?.id === item.id || undefined}
                  style={{ left: item.start * zoom, width: Math.max(6, item.length * zoom - 2), translate: ghost?.id === item.id ? `${ghost.dx}px` : undefined }}>
                  <button type="button" aria-pressed={picked === item.id} aria-label={`${row.name}: ${label}, at ${item.start.toFixed(1)} seconds, ${item.length.toFixed(1)} long`}
                    onPointerDown={(event) => down(event, item.id, "body")} onPointerMove={moveTo} onPointerUp={up} onPointerCancel={up}
                    onClick={() => onPick(item.id)} onKeyDown={(event) => keys(event, item.id)}>
                    {hit.kind === "clip" || hit.kind === "layer" ? <><Strip media={media} from={hit.item.from} to={hit.item.to} width={item.length * zoom} /><span className="ed-tag">{label}{hit.item.speed !== 1 && ` ${Math.round(hit.item.speed * 100)}%`}</span></>
                      : hit.kind === "sound" ? <><Wave media={media} from={hit.item.from} to={hit.item.to} width={item.length * zoom} /><span className="ed-said" data-emotion={hit.item.by?.own ? undefined : hit.item.emotion}>{label}</span></>
                      : <span className="ed-said">{label}</span>}
                  </button>
                  {keys_.map((k) => <i key={k.at} className="ed-key" style={{ left: k.at * zoom }} aria-hidden="true" />)}
                  {picked === item.id && (["start", "end"] as const).map((side) => (
                    <span key={side} className="ed-grip" data-side={side} aria-hidden="true" onPointerDown={(event) => down(event, item.id, side)} onPointerMove={moveTo} onPointerUp={up} onPointerCancel={up} />
                  ))}
                </li>
              );
            })}
          </ul>
        ))}
        {ghost && <i className="ed-mark" style={{ left: ghost.mark * zoom }} aria-hidden="true" />}
        {guide >= 0 && <i className="ed-guide" style={{ left: guide * zoom }} aria-hidden="true" />}
        <div className="ed-head" aria-hidden="true" />
      </div>
    </div>
  );
}

/** A clip as a strip of film, with its sound along the bottom. */
const Strip = memo(function Strip({ media, from, to, width }: { media?: Media; from: number; to: number; width: number }) {
  if (!media) return null;
  const tile = Math.max(24, Math.min(120, (media.width / media.height) * 64)), many = Math.min(80, Math.ceil(width / tile));
  return (
    <span className="ed-strip" aria-hidden="true">
      {Array.from({ length: many }, (_, i) => {
        const at = media.seconds ? (from + ((i + 0.5) / many) * (to - from)) / media.seconds : 0;
        return <i key={i} style={{ width: width / many, backgroundImage: `url(${media.thumbs[Math.min(media.thumbs.length - 1, Math.floor(at * media.thumbs.length))]})` }} />;
      })}
      {media.peaks.length > 0 && <Wave media={media} from={from} to={to} width={width} />}
    </span>
  );
});

const Wave = memo(function Wave({ media, from, to, width }: { media?: Media; from: number; to: number; width: number }) {
  if (!media?.peaks.length) return null;
  const bars = Math.max(2, Math.min(600, Math.floor(width / 3)));
  const path = Array.from({ length: bars }, (_, i) => {
    const a = Math.floor((from + (i / bars) * (to - from)) / peakStep), b = Math.max(a + 1, Math.floor((from + ((i + 1) / bars) * (to - from)) / peakStep));
    const high = Math.max(0.06, Math.min(1, Math.max(0, ...media.peaks.slice(a, b)) * 1.4)) * 10;
    return `M${i + 0.5} ${10 - high}V${10 + high}`;
  }).join("");
  return <svg className="ed-wave" viewBox={`0 0 ${bars} 20`} preserveAspectRatio="none" aria-hidden="true"><path d={path} /></svg>;
});
