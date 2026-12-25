"use client";

import { useEffect, useRef, type ReactNode } from "react";
import * as e from "../../lib/editor.ts";
import { languageCodes, languages, type Language } from "../../lib/types.ts";
import { drawJoin, gradeNames, joinNames, styles, type Line } from "../looks/looks.ts";
import { fontOf, letters } from "../looks/letters.ts";
import { family } from "../studio/film.ts";
import { Icon } from "../studio/icons.tsx";

type Commit = (next: e.Project, key?: string) => void;

export function Slide({ label, value, min, max, step, show, onChange }: { label: string; value: number; min: number; max: number; step: number; show: (n: number) => string; onChange: (n: number) => void }) {
  return (
    <label className="ed-slide"><span>{label}</span><output>{show(value)}</output>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={show(value)} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}
export function Choose<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <label className="ed-choose"><span>{label}</span><select value={value} onChange={(event) => onChange(event.target.value as T)}>{options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>;
}
const percent = (n: number) => `${Math.round(n * 100)}%`;
const names = <T extends string>(of: Record<T, string>) => Object.entries(of) as [T, string][];
const motions: Record<e.Motion, string> = { none: "Still", push: "Push in", pull: "Pull out", drift: "Drift", punch: "Punch in", shake: "Shake" };
const shapes: Record<e.Shape, string> = { tall: "Tall, for Reels", square: "Square", wide: "Wide, for YouTube" };

/** Everything that can be changed about the picked item. */
export function Adjust({ project, picked, at, room, onChange, onSeek, onRemove, children }: { /** What comes first, such as directing a spoken line. */ children?: ReactNode; project: e.Project; picked: string; at: number; room: (id: string) => number; onChange: Commit; onSeek: (at: number) => void; onRemove: () => void }) {
  const hit = e.find(project, picked);
  if (!hit) return <p className="aside">Pick a clip, words or a sound on the timeline to change it here.</p>;
  const { item, start, length } = hit, set = (next: Record<string, unknown>) => onChange(e.change(project, item.id, next), `${item.id}${Object.keys(next)}`);
  const place = "place" in item ? e.placeAt(item, at - start) : null;
  const put = (next: Partial<e.Place>, key = false) => onChange(e.place(project, item.id, next, at, key), key ? "" : `${item.id}${Object.keys(next)}`);
  const inside = at >= start - 0.001 && at <= start + length + 0.001, keys = "keys" in item ? item.keys : [];
  const here = keys.find((k) => Math.abs(k.at - (at - start)) < 0.045);
  const setKeys = (next: e.Key[]) => set({ keys: next, ...next.length ? {} : { place: place ?? e.still } });
  const time = (label: string, side: "start" | "end", value: number) => (
    <label className="ed-choose"><span>{label}</span><input type="number" min={0} step={0.1} value={Math.round(value * 100) / 100} onChange={(event) => { const n = event.target.valueAsNumber; if (n >= 0) onChange(e.trim(project, item.id, side, n, room(item.id)), `${item.id}${side}`); }} /></label>
  );
  return (
    <div className="ed-adjust">
      {children}
      {hit.kind === "text" && (
        <>
          <label className="field"><span>Words</span><textarea rows={2} maxLength={300} dir="auto" value={hit.item.text} onChange={(event) => set({ text: event.target.value, language: e.drawnOf(event.target.value, hit.item.language) })} /></label>
          <Choose label="Style" value={hit.item.look ?? "same"} options={[["same", "Same as the video"], ...e.letterings.map((l): [e.Lettering, string] => [l, letters[l].name]), ...e.looks.map((l): [e.Look, string] => [l, `${styles[l].name} look`])]} onChange={(look) => set({ look: look === "same" ? undefined : look })} />
          <Choose label="Shown as" value={hit.item.role} options={[["title", "Title"], ["caption", "Caption"]]} onChange={(role) => set({ role })} />
        </>
      )}
      {(hit.kind === "clip" || hit.kind === "layer") && (
        <>
          <Choose label="Movement" value={hit.item.motion} options={names(motions)} onChange={(motion) => set({ motion })} />
          {hit.kind === "clip" && project.clips[0].id !== item.id && <Choose label="Transition in" value={hit.item.join} options={names(joinNames)} onChange={(join) => set({ join })} />}
          {hit.kind === "clip" && <Choose label="Colour" value={hit.item.grade} options={names(gradeNames)} onChange={(grade) => set({ grade })} />}
        </>
      )}
      {!children && "speed" in item && <Slide label="Speed" value={item.speed} min={0.25} max={4} step={0.05} show={(n) => `${n.toFixed(2).replace(/0$/, "")}×`} onChange={(speed) => set({ speed })} />}
      {"volume" in item && <Slide label="Volume" value={item.volume} min={0} max={2} step={0.05} show={percent} onChange={(volume) => set({ volume })} />}
      {place && (
        <fieldset>
          <legend>Position and keyframes</legend>
          <Slide label="Size" value={place.scale} min={0.1} max={4} step={0.01} show={percent} onChange={(scale) => put({ scale })} />
          <Slide label="Across" value={place.x} min={-1} max={1} step={0.005} show={percent} onChange={(x) => put({ x })} />
          <Slide label="Down" value={place.y} min={-1} max={1} step={0.005} show={percent} onChange={(y) => put({ y })} />
          <Slide label="Turn" value={place.turn} min={-180} max={180} step={1} show={(n) => `${Math.round(n)}°`} onChange={(turn) => put({ turn })} />
          <Slide label="Solid" value={place.fade} min={0} max={1} step={0.01} show={percent} onChange={(fade) => put({ fade })} />
          <div className="controls">
            <button type="button" className="tool" data-on={here ? true : undefined} disabled={!inside} onClick={() => here ? setKeys(keys.filter((k) => k !== here)) : put({}, true)}><Icon name="key" solid={Boolean(here)} />{here ? "Remove keyframe" : "Add keyframe"}</button>
            {keys.length > 1 && <button type="button" className="tool" onClick={() => { const next = keys.find((k) => k.at + start > at + 0.045) ?? keys[0]; onSeek(start + next.at); }}>Next keyframe</button>}
            {(keys.length > 0 || Object.entries(e.still).some(([k, v]) => place[k as keyof e.Place] !== v)) && <button type="button" className="tool" onClick={() => set({ keys: [], place: e.still })}>Reset</button>}
          </div>
          <p className="aside">{keys.length ? "Move the playhead and change something. It animates between the diamonds." : "Add a keyframe, move the playhead, then change something to animate it."}</p>
        </fieldset>
      )}
      {hit.kind === "clip" && <label className="tick"><input type="checkbox" checked={hit.item.whole} onChange={(event) => set({ whole: event.target.checked })} /><span>Show the whole picture</span></label>}
      {children && "speed" in item && <Slide label="Speed" value={item.speed} min={0.25} max={4} step={0.05} show={(n) => `${n.toFixed(2).replace(/0$/, "")}×`} onChange={(speed) => set({ speed })} />}
      <div className="ed-pair">{hit.kind !== "clip" && time("Starts", "start", start)}{time("Ends", "end", start + length)}</div>
      <button type="button" className="tool" onClick={onRemove}><Icon name="bin" />Delete</button>
    </div>
  );
}

const sample = (words: string[], role: Line["role"]): Line => ({ text: words.join(" "), language: "hi-IN", role, now: 0.75, length: 3, words: words.map((text, i) => ({ text, start: i * 0.5, end: i * 0.5 + 0.5 })) });

/** Each look, drawn by the same code that draws the video. */
function LookPicture({ look, thumb }: { look: e.Look; thumb: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let gone = false;
    (async () => {
      const line = look === "kolam" ? { ...sample(["नई", "सुबह"], "title"), now: 1.8 } : sample(look === "poster" ? ["नई", "चाय"] : ["आज", "की", "चाय"], "caption");
      const picture = new Image();
      await Promise.all([thumb ? new Promise<void>((done) => { picture.onload = picture.onerror = () => done(); picture.src = thumb; }) : null, document.fonts.load(`700 90px ${family("hi-IN")}`, line.text)]);
      const c = canvas.current, p = c?.getContext("2d");
      if (gone || !c || !p) return;
      const [w, h] = [1080, 1350];
      p.setTransform(c.width / w, 0, 0, c.width / w, 0, 0);
      const g = p.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#8f98d8"); g.addColorStop(0.55, "#d99a86"); g.addColorStop(1, "#5a3f63");
      p.fillStyle = g; p.fillRect(0, 0, w, h);
      if (picture.naturalWidth) { const s = Math.max(w / picture.naturalWidth, h / picture.naturalHeight); p.drawImage(picture, (w - picture.naturalWidth * s) / 2, (h - picture.naturalHeight * s) / 2, picture.naturalWidth * s, picture.naturalHeight * s); }
      p.textBaseline = "middle";
      styles[look].dress?.(p, w, h, 0.4, true);
      p.save(); styles[look][line.role](p, w, h, line); p.restore();
    })();
    return () => { gone = true; };
  }, [look, thumb]);
  return <canvas ref={canvas} width={270} height={337} aria-hidden="true" />;
}

/** Halfway through the transition, so its shape can be seen. */
function JoinPicture({ join }: { join: Exclude<e.Join, "look"> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current!, p = c.getContext("2d")!, flat = (a: string, b: string) => { const x = Object.assign(document.createElement("canvas"), { width: 160, height: 90 }), q = x.getContext("2d")!, g = q.createLinearGradient(0, 0, 160, 90); g.addColorStop(0, a); g.addColorStop(1, b); q.fillStyle = g; q.fillRect(0, 0, 160, 90); return x; };
    p.setTransform(1, 0, 0, 1, 0, 0);
    drawJoin(p, join, flat("#3c4279", "#6d76c4"), flat("#ffd2ae", "#f0925a"), join === "cut" ? 1 : join === "slam" ? 0.1 : 0.5, 160, 90);
  }, [join]);
  return <canvas ref={canvas} width={160} height={90} aria-hidden="true" />;
}

export function Looks({ project, thumb, onChange }: { project: e.Project; thumb: string; onChange: Commit }) {
  const every = project.clips.slice(1), join = every.length && every.every((c) => c.join === every[0].join) ? every[0].join : "";
  return (
    <>
      <fieldset className="ed-looks"><legend>Look</legend>
        {e.looks.map((look) => (
          <label key={look}><input type="radio" name="look" checked={project.look === look} onChange={() => onChange({ ...project, look, letters: undefined })} /><LookPicture look={look} thumb={thumb} /><strong>{styles[look].name}</strong><span>{styles[look].note}</span></label>
        ))}
      </fieldset>
      <Choose label="Shape" value={project.shape} options={names(shapes)} onChange={(shape) => onChange({ ...project, shape })} />
      <fieldset className="ed-joins"><legend>Transition between all clips</legend>
        {e.joins.filter((j) => j !== "look").map((j) => (
          <label key={j}><input type="radio" name="join" disabled={!every.length} checked={join === j} onChange={() => onChange({ ...project, clips: project.clips.map((c, i) => i ? { ...c, join: j } : c) })} /><JoinPicture join={j} /><span>{joinNames[j]}</span></label>
        ))}
      </fieldset>
      {!every.length && <p className="aside">Add or split a clip to use transitions.</p>}
    </>
  );
}

export function Tongues({ label, value, any, onChange }: { label: string; value: Language | ""; any?: string; onChange: (v: Language | "") => void }) {
  return <Choose label={label} value={value} options={[...any ? [["", any] as ["", string]] : [], ...languageCodes.map((c): [Language, string] => [c, c === "en-IN" ? languages[c].name : `${languages[c].own}, ${languages[c].name}`])]} onChange={onChange} />;
}

export function Tabs<T extends string>({ label, tabs, value, onChange, children }: { label: string; tabs: [T, string][]; value: T; onChange: (v: T) => void; children: ReactNode }) {
  const list = useRef<HTMLDivElement>(null);
  return (
    <>
      <div className="ed-tabs" role="tablist" aria-label={label} ref={list} onKeyDown={(event) => {
        const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!by) return;
        event.preventDefault();
        event.stopPropagation();
        const n = (tabs.findIndex(([id]) => id === value) + by + tabs.length) % tabs.length;
        onChange(tabs[n][0]);
        (list.current!.children[n] as HTMLElement).focus();
      }}>
        {tabs.map(([id, name]) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={value === id} aria-controls={`panel-${label.replace(/ /g, "-")}`} tabIndex={value === id ? 0 : -1} onClick={() => onChange(id)}>{name}</button>)}
      </div>
      <div className="ed-body" role="tabpanel" id={`panel-${label.replace(/ /g, "-")}`} aria-labelledby={`tab-${value}`} tabIndex={0}>{children}</div>
    </>
  );
}
