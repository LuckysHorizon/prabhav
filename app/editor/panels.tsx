"use client";

import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import * as e from "../../lib/editor.ts";
import { type Language } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { drawGrade, drawJoin, gradeNames, joinNames, styles, type Line } from "../looks/looks.ts";
import { fontsFor } from "../looks/fonts.ts";
import { fontOf, letters } from "../looks/letters.ts";
import { family } from "../studio/film.ts";
import { Pick, tongues } from "../pick.tsx";
import { Icon, type IconName } from "../studio/icons.tsx";

type Commit = (next: e.Project, key?: string) => void;

/** A slider with its number beside it, which can be typed. `rest` is the value that changes nothing. */
export function Slide({ label, value, min, max, step, unit, by = 1, rest = min, onChange }: { label: string; value: number; min: number; max: number; step: number; unit: string; /** How many of the unit make one. */ by?: number; rest?: number; onChange: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null), id = useId();
  const part = (n: number) => ((Math.min(max, Math.max(min, n)) - min) / (max - min)) * 100, tidy = String(Math.round(value * by * 100) / 100);
  return (
    <div className="ed-slide" role="group" aria-labelledby={id}>
      <span id={id}>{label}</span>
      <span className="ed-number"><input type="text" inputMode="decimal" aria-label={`${label}, typed`} value={typed ?? tidy} style={{ width: `${Math.max(2, (typed ?? tidy).length) + 0.6}ch` }}
        onFocus={(event) => event.target.select()} onBlur={() => setTyped(null)} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
        onChange={(event) => { setTyped(event.target.value); const n = Number(event.target.value.replace(",", ".")); if (event.target.value.trim() && Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n / by))); }} />{unit}</span>
      <input type="range" aria-labelledby={id} min={min} max={max} step={step} value={value} aria-valuetext={`${tidy}${unit}`} style={{ ["--a" as string]: `${Math.min(part(rest), part(value))}%`, ["--b" as string]: `${Math.max(part(rest), part(value))}%` }}
        onChange={(event) => onChange(Number(event.target.value))} onDoubleClick={() => onChange(rest === min ? max > 1 ? 1 : max : rest)} />
    </div>
  );
}
/** A button that is only an icon. Its name, and its key, show when it's pointed at. */
export function Act({ icon, label, keys, solid, word, ...rest }: { icon: IconName; label: string; keys?: string; solid?: boolean; /** Shown beside the icon when there is room. */ word?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className="ed-act" aria-label={label} data-tip={label} data-keys={keys} {...rest}><Icon name={icon} solid={solid} />{word && <span aria-hidden="true">{word}</span>}</button>;
}
/** A line between two panels. Drag it, or use the arrow keys. Double-click puts it back. */
export function Grip({ side, label, now, min, max, onSize }: { side: "left" | "right" | "time"; label: string; now: number; min: number; max: number; onSize: (n: number | undefined) => void }) {
  const from = useRef<{ x: number; y: number; size: number } | null>(null), fit = (n: number) => Math.round(Math.min(max, Math.max(min, n)));
  const size = (event: { currentTarget: HTMLElement }) => { const r = event.currentTarget.parentElement!.querySelector(`.ed-${side}`)!.getBoundingClientRect(); return side === "time" ? r.height : r.width; };
  return (
    <div className="ed-pull" data-side={side} role="separator" tabIndex={0} aria-label={label} aria-orientation={side === "time" ? "horizontal" : "vertical"} aria-valuenow={Math.round(now)} aria-valuemin={min} aria-valuemax={Math.round(max)}
      onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); from.current = { x: event.clientX, y: event.clientY, size: size(event) }; }}
      onPointerMove={(event) => { const f = from.current; if (f) onSize(fit(f.size + (side === "left" ? event.clientX - f.x : side === "right" ? f.x - event.clientX : f.y - event.clientY))); }}
      onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }} onDoubleClick={() => onSize(undefined)}
      onKeyDown={(event) => { const by = { ArrowLeft: side === "right" ? 16 : -16, ArrowRight: side === "right" ? -16 : 16, ArrowUp: 16, ArrowDown: -16 }[event.key]; if (!by || (side === "time") !== /Up|Down/.test(event.key)) return; event.preventDefault(); event.stopPropagation(); onSize(fit(size(event) + by)); }} />
  );
}
/** `later` is for what most videos never need. It starts closed. */
export function Section({ name, later, children }: { name: string; later?: boolean; children: ReactNode }) {
  return <details className="ed-sec" open={!later}><summary><Icon name="open" />{name}</summary><div>{children}</div></details>;
}
export function Choose<T extends string>({ options, ...rest }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <Pick {...rest} options={options.map(([value, name]) => ({ value, name }))} />;
}
const names = <T extends string>(of: Record<T, string>) => Object.entries(of) as [T, string][];
const motions: Record<e.Motion, string> = { none: "Still", push: "Push in", pull: "Pull out", drift: "Drift", punch: "Punch in", shake: "Shake" };
const shapes: Record<e.Shape, string> = { tall: "Tall, for Reels", square: "Square", wide: "Wide, for YouTube" };

/** Everything that can be changed about the picked item. */
export function Adjust({ project, picked, at, room, onChange, onSeek, onRemove, name, children }: { /** The file it comes from. */ name?: string; /** What comes first, such as directing a spoken line. */ children?: ReactNode; project: e.Project; picked: string; at: number; room: (id: string) => number; onChange: Commit; onSeek: (at: number) => void; onRemove: () => void }) {
  const hit = e.find(project, picked);
  if (!hit) return <div className="ed-none"><Icon name="adjust" /><p>Pick something on the timeline to change it here</p></div>;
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
      <p className="ed-what"><Icon name={hit.kind === "text" ? hit.item.role : hit.kind === "sound" ? hit.item.role === "voice" ? "mic" : "music" : hit.kind === "clip" ? "film" : "layer"} /><strong dir="auto">{hit.kind === "text" ? hit.item.text : (hit.kind === "sound" && hit.item.said) || name || "Clip"}</strong><span>{length.toFixed(1)}s</span></p>
      {children}
      {hit.kind === "text" && (
        <Section name="Words">
          <label className="field"><span>Words</span><textarea rows={2} maxLength={300} dir="auto" value={hit.item.text} onChange={(event) => set({ text: event.target.value, language: e.drawnOf(event.target.value, hit.item.language) })} /></label>
          <Choose label="Style" value={hit.item.look ?? "same"} options={[["same", "Same as the video"], ...e.letterings.map((l): [e.Lettering, string] => [l, letters[l].name]), ...e.looks.map((l): [e.Look, string] => [l, `${styles[l].name} look`])]} onChange={(look) => set({ look: look === "same" ? undefined : look })} />
          <Choose label="Font" value={hit.item.font ?? "same"} options={[["same", "Same as the video"], ...fontsFor(hit.item.language).map((f): [e.Font, string] => [f.id, f.name])]} onChange={(font) => set({ font: font === "same" ? undefined : font })} />
          <Choose label="Shown as" value={hit.item.role} options={[["title", "Title"], ["caption", "Caption"]]} onChange={(role) => set({ role })} />
        </Section>
      )}
      {(hit.kind === "clip" || hit.kind === "layer") && (
        <Section name="Picture">
          <Choose label="Movement" value={hit.item.motion} options={names(motions)} onChange={(motion) => set({ motion })} />
          {hit.kind === "clip" && project.clips[0].id !== item.id && <Choose label="Transition in" value={hit.item.join} options={names(joinNames)} onChange={(join) => set({ join })} />}
          {hit.kind === "clip" && <Choose label="Colour" value={hit.item.grade} options={names(gradeNames)} onChange={(grade) => set({ grade })} />}
          {hit.kind === "clip" && <label className="tick"><input type="checkbox" checked={hit.item.whole} onChange={(event) => set({ whole: event.target.checked })} /><span>Show the whole picture</span></label>}
        </Section>
      )}
      {"speed" in item && (
        <Section name="Speed and sound">
          <Slide label="Speed" value={item.speed} min={0.25} max={4} step={0.05} unit="×" rest={1} onChange={(speed) => set({ speed })} />
          <Slide label="Volume" value={item.volume} min={0} max={2} step={0.05} unit="%" by={100} onChange={(volume) => set({ volume })} />
        </Section>
      )}
      {place && (
        <Section name="Position and keyframes" later={hit.kind === "clip"}>
          <Slide label="Size" value={place.scale} min={0.1} max={4} step={0.01} unit="%" by={100} rest={1} onChange={(scale) => put({ scale })} />
          <Slide label="Across" value={place.x} min={-1} max={1} step={0.005} unit="%" by={100} rest={0} onChange={(x) => put({ x })} />
          <Slide label="Down" value={place.y} min={-1} max={1} step={0.005} unit="%" by={100} rest={0} onChange={(y) => put({ y })} />
          <Slide label="Turn" value={place.turn} min={-180} max={180} step={1} unit="°" rest={0} onChange={(turn) => put({ turn })} />
          <Slide label="Solid" value={place.fade} min={0} max={1} step={0.01} unit="%" by={100} onChange={(fade) => put({ fade })} />
          <div className="controls">
            <button type="button" className="tool" data-on={here ? true : undefined} disabled={!inside} onClick={() => here ? setKeys(keys.filter((k) => k !== here)) : put({}, true)}><Icon name="key" solid={Boolean(here)} />{here ? "Remove keyframe" : "Add keyframe"}</button>
            {keys.length > 1 && <button type="button" className="tool" onClick={() => { const next = keys.find((k) => k.at + start > at + 0.045) ?? keys[0]; onSeek(start + next.at); }}>Next keyframe</button>}
            {(keys.length > 0 || Object.entries(e.still).some(([k, v]) => place[k as keyof e.Place] !== v)) && <button type="button" className="tool" onClick={() => set({ keys: [], place: e.still })}>Reset</button>}
          </div>
          <p className="aside">{keys.length ? "Move the playhead and change something. It animates between the diamonds." : "Add a keyframe, move the playhead, then change something to animate it."}</p>
        </Section>
      )}
      <Section name="Timing" later><div className="ed-pair">{hit.kind !== "clip" && time("Starts", "start", start)}{time("Ends", "end", start + length)}</div></Section>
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

/** Two frames of the person's own video, or two plain colours until there are any. */
async function frames(sources: string[], w: number, h: number) {
  const plain = [["#3c4279", "#6d76c4"], ["#ffd2ae", "#f0925a"]];
  return Promise.all(plain.map(async ([from, to], i) => {
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), p = c.getContext("2d")!, g = p.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, from); g.addColorStop(1, to); p.fillStyle = g; p.fillRect(0, 0, w, h);
    const picture = new Image();
    if (sources[i]) { await new Promise<void>((done) => { picture.onload = picture.onerror = () => done(); picture.src = sources[i]; }); }
    if (picture.naturalWidth) { const s = Math.max(w / picture.naturalWidth, h / picture.naturalHeight); p.drawImage(picture, (w - picture.naturalWidth * s) / 2, (h - picture.naturalHeight * s) * 0.4, picture.naturalWidth * s, picture.naturalHeight * s); }
    // The second is tinted, so the two stay apart even when both clips show the same place.
    if (i && picture.naturalWidth) { p.fillStyle = "rgb(40 44 170 / 0.62)"; p.fillRect(0, 0, w, h); }
    return c;
  }));
}
/** The transition between their own first two clips. It rests halfway, and plays when pointed at or chosen. */
function JoinPicture({ join, from, to, play }: { join: Exclude<e.Join, "look">; from: string; to: string; play: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let gone = false, frame = 0;
    (async () => {
      const [w, h] = [192, 120], [a, b] = await frames([from, to], w, h), c = canvas.current, p = c?.getContext("2d");
      if (gone || !c || !p) return;
      const draw = (t: number) => { p.setTransform(1, 0, 0, 1, 0, 0); p.clearRect(0, 0, w, h); drawJoin(p, join, a, b, t, w, h); };
      const rest = () => {
        // A straight cut has no halfway, so both sides of it are shown.
        if (join === "cut") { p.drawImage(a, 0, 0); p.save(); p.beginPath(); p.rect(w / 2, 0, w / 2, h); p.clip(); p.drawImage(b, 0, 0); p.restore(); p.fillStyle = "#fff"; p.fillRect(w / 2 - 1, 0, 2, h); }
        else draw({ slam: 0.1, dip: 0.36, line: 0.5, fade: 0.5, slide: 0.5, zoom: 0.42, dots: 0.45 }[join]);
      };
      rest();
      if (!play || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const begin = performance.now(), tick = () => { const t = (performance.now() - begin) / 1000; if (t > 1.9) { rest(); return; } if (join === "cut") p.drawImage(t < 0.5 ? a : b, 0, 0); else if (t < 0.35) p.drawImage(a, 0, 0); else draw(Math.min(1, (t - 0.35) / 0.8)); frame = requestAnimationFrame(tick); };
      frame = requestAnimationFrame(tick);
    })();
    return () => { gone = true; cancelAnimationFrame(frame); };
  }, [join, from, to, play]);
  return <canvas ref={canvas} width={192} height={120} aria-hidden="true" />;
}
function GradePicture({ grade, thumb }: { grade: e.Grade; thumb: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let gone = false;
    frames([thumb], 192, 120).then(([a]) => { const p = canvas.current?.getContext("2d"); if (gone || !p) return; p.setTransform(1, 0, 0, 1, 0, 0); p.drawImage(a, 0, 0); if (grade !== "none") drawGrade(p, grade, 192, 120); });
    return () => { gone = true; };
  }, [grade, thumb]);
  return <canvas ref={canvas} width={192} height={120} aria-hidden="true" />;
}
/** What the chosen one is like. The others keep only their names, so the pictures can speak. */
const About = ({ children }: { children: ReactNode }) => <p className="aside ed-about">{children}</p>;

/** Two ways to do the same thing, side by side. */
export function Switch<T extends string>({ label, name, value, options, onChange }: { label: string; name: string; value: T; options: { value: T; name: string; icon: IconName; note: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="ed-switch"><legend className="hidden">{label}</legend>
      <div>{options.map((o) => <label key={o.value}><input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} /><Icon name={o.icon} /><span>{o.name}</span></label>)}</div>
      <About>{options.find((o) => o.value === value)?.note}</About>
    </fieldset>
  );
}

const manner: Record<string, string> = { narration: "Narrator", suspense: "Suspense", devotional: "Devotional", ads: "Adverts", latenight: "Late night", romantic: "Romantic", conversation: "Everyday", conversational: "Everyday", companion: "Friendly", stories: "Storyteller", banking: "Formal" };
/** The voices that suit a language, each of which can be heard before it's chosen. */
export function Performer({ voice, onVoice, onHear }: { voice: { language: Language; speaker: "man" | "woman"; voice: string }; onVoice: (speaker: "man" | "woman", voice?: string) => void; onHear: (voice: string) => Promise<void> }) {
  const [busy, setBusy] = useState(""), [problem, setProblem] = useState("");
  const hear = async (id: string) => { setBusy(id); setProblem(""); try { await onHear(id); } catch (error) { setProblem(error instanceof Error ? error.message : "The voice couldn't be played. Try again."); } finally { setBusy(""); } };
  return (
    <div className="ed-cast">
      <Choose label="Voice" value={voice.speaker} options={[["woman", "Woman"], ["man", "Man"]]} onChange={(v) => onVoice(v)} />
      <ul aria-label="Voices">
        {voices[voice.language][voice.speaker].map((v) => (
          <li key={v.id}>
            <label><input type="radio" name="performer" checked={voice.voice === v.id} onChange={() => onVoice(voice.speaker, v.id)} /><i aria-hidden="true">{v.name[0]}</i><span><strong>{v.name}</strong><small>{manner[v.id.split("_")[2]] ?? "Everyday"}</small></span></label>
            <button type="button" className="ed-act" aria-label={busy === v.id ? `Getting ${v.name}'s voice` : `Hear ${v.name}`} disabled={busy !== ""} onClick={() => hear(v.id)}>{busy === v.id ? <span className="ed-spin" aria-hidden="true" /> : <Icon name="play" solid />}</button>
          </li>
        ))}
      </ul>
      {problem && <p className="problem" role="alert">{problem}</p>}
    </div>
  );
}

export function Looks({ project, thumb, next, onChange }: { project: e.Project; /** A frame of the first clip, and of the second. */ thumb: string; next: string; onChange: Commit }) {
  const [playing, setPlaying] = useState({ id: "", n: 0 }), start = (id: string) => setPlaying((p) => ({ id, n: p.n + 1 }));
  const every = project.clips.slice(1), join = every.length && every.every((c) => c.join === every[0].join) ? every[0].join : "", grade = project.clips.length && project.clips.every((c) => c.grade === project.clips[0].grade) ? project.clips[0].grade : "";
  return (
    <>
      <fieldset className="ed-looks"><legend>Style</legend>
        {e.looks.map((look) => <label key={look}><input type="radio" name="look" checked={project.look === look} onChange={() => onChange({ ...project, look, letters: undefined })} /><LookPicture look={look} thumb={thumb} /><strong>{styles[look].name}</strong></label>)}
        <About>{styles[project.look].note}</About>
      </fieldset>
      <fieldset className="ed-shapes"><legend>Shape</legend>
        {(Object.keys(shapes) as e.Shape[]).map((shape) => <label key={shape}><input type="radio" name="shape" checked={project.shape === shape} onChange={() => onChange({ ...project, shape })} /><i data-shape={shape} aria-hidden="true" /><strong>{shapes[shape].split(",")[0]}</strong><small>{{ tall: "Reels", square: "Feed posts", wide: "YouTube" }[shape]}</small></label>)}
      </fieldset>
      <fieldset className="ed-joins"><legend>Colour</legend>
        {e.grades.map((g) => <label key={g}><input type="radio" name="grade" disabled={!project.clips.length} checked={grade === g} onChange={() => onChange({ ...project, clips: project.clips.map((c) => ({ ...c, grade: g })) })} /><GradePicture grade={g} thumb={thumb} /><span>{g === "mono" ? "Mono" : gradeNames[g]}</span></label>)}
      </fieldset>
      <fieldset className="ed-joins"><legend>Transitions</legend>
        {e.joins.filter((j) => j !== "look").map((j) => (
          <label key={j} onPointerEnter={(event) => { if (event.pointerType === "mouse") start(j); }}><input type="radio" name="join" disabled={!every.length} checked={join === j} onChange={() => { start(j); onChange({ ...project, clips: project.clips.map((c, i) => i ? { ...c, join: j } : c) }); }} /><JoinPicture join={j} from={thumb} to={next || thumb} play={playing.id === j ? playing.n : 0} /><span>{joinNames[j]}</span></label>
        ))}
        <About>{every.length ? "Used between all your clips. To change just one, pick the clip on the timeline." : "Add or split a clip to use transitions."}</About>
      </fieldset>
    </>
  );
}

export function Tongues({ label, value, any, onChange }: { label: string; value: Language | ""; any?: string; onChange: (v: Language | "") => void }) {
  return <Pick<Language | ""> label={label} value={value} options={any ? [{ value: "", name: any }, ...tongues] : tongues} onChange={onChange} />;
}

export function Tabs<T extends string>({ label, tabs, icons, value, onChange, children }: { label: string; tabs: [T, string][]; /** With icons, the tabs stand in a column. */ icons?: Record<T, IconName>; value: T; onChange: (v: T) => void; children: ReactNode }) {
  const list = useRef<HTMLDivElement>(null);
  return (
    <>
      <div className="ed-tabs" role="tablist" aria-label={label} aria-orientation={icons ? "vertical" : undefined} data-rail={icons ? true : undefined} ref={list} style={{ ["--n" as string]: tabs.findIndex(([id]) => id === value), ["--of" as string]: tabs.length }} onKeyDown={(event) => {
        const by = event.key === (icons ? "ArrowDown" : "ArrowRight") ? 1 : event.key === (icons ? "ArrowUp" : "ArrowLeft") ? -1 : 0;
        if (!by) return;
        event.preventDefault();
        event.stopPropagation();
        const n = (tabs.findIndex(([id]) => id === value) + by + tabs.length) % tabs.length;
        onChange(tabs[n][0]);
        (list.current!.children[n] as HTMLElement).focus();
      }}>
        {tabs.map(([id, name]) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={value === id} aria-controls={`panel-${label.replace(/ /g, "-")}`} tabIndex={value === id ? 0 : -1} onClick={() => onChange(id)}>{icons && <Icon name={icons[id]} />}{name}</button>)}
      </div>
      <div className="ed-body" role="tabpanel" id={`panel-${label.replace(/ /g, "-")}`} aria-labelledby={`tab-${value}`} tabIndex={0}>{children}</div>
    </>
  );
}
