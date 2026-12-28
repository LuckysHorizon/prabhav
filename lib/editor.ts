import { joined, roomOf } from "./phrases.ts";
import { drawings, languages, type CueSound, type Delivery, type Drawn, type Emotion, type Language } from "./types.ts";
import type { Word } from "./revoice.ts";

/** The editor's project and every change that can be made to it. Nothing here touches the screen, so it can all be tested. */
export const looks = ["plain", "poster", "signal", "kolam"] as const;
export const shapes = ["tall", "square", "wide"] as const;
export const motions = ["none", "push", "pull", "drift", "punch", "shake"] as const;
export const joins = ["cut", "look", "fade", "dip", "slide", "zoom", "line", "dots", "slam"] as const;
export const grades = ["none", "warm", "cool", "mono", "dusk", "bold"] as const;
/** Ways to letter the words, each with its own typeface and background. */
export const letterings = ["highlight", "label", "pop", "ribbon", "cinema", "board"] as const;
export type Look = (typeof looks)[number];
export type Lettering = (typeof letterings)[number];
/** Typefaces people can ask for by name. app/looks/fonts.ts says which languages each one has. */
export const fonts = ["anek", "poppins", "montserrat", "inter", "hind", "mukta", "baloo", "noto", "tiro", "teko", "bebas", "anton", "manjari"] as const;
export type Font = (typeof fonts)[number];
export type Shape = (typeof shapes)[number];
export type Motion = (typeof motions)[number];
export type Join = (typeof joins)[number];
export type Grade = (typeof grades)[number];

export const sizes: Record<Shape, [number, number]> = { tall: [1080, 1920], square: [1080, 1080], wide: [1920, 1080] };

/** Where something is: x and y as a share of the frame from its usual place, then size, turn in degrees, and how solid it is. */
export type Place = { x: number; y: number; scale: number; turn: number; fade: number };
/** A keyframe. `at` is seconds from the start of the item. */
export type Key = Place & { at: number };
export const still: Place = { x: 0, y: 0, scale: 1, turn: 0, fade: 1 };

type Item = { id: string; place: Place; keys: Key[] };
/** `from` and `to` are seconds inside the file. A picture has no time of its own, so there they are just a length. */
export type Clip = Item & { media: string; from: number; to: number; speed: number; volume: number; motion: Motion; join: Join; grade: Grade; whole: boolean };
export type Layer = Clip & { start: number };
export type Text = Item & { text: string; language: Drawn; role: "title" | "caption"; look?: Look | Lettering; font?: Font; start: number; length: number; words: Word[] };
export type Sound = { character?: string; id: string; media: string; role: "voice" | "music"; start: number; from: number; to: number; volume: number; speed: number; ai: boolean; said?: string; /** When each word is said, in seconds inside the file. */ words?: Word[]; before: number; after: number; /** Who says it. A lent voice itself is never kept. */ by?: Performer; /** Every recording of this line, the one in use included. */ takes?: Take[] } & Way;
/** How a line is said. */
export type Way = { emotion?: Emotion; delivery?: Delivery; sound?: CueSound; backup?: boolean };
export type Performer = { language: Language; speaker: "man" | "woman"; voice?: string; own?: boolean };
/** One recording of a line. `shown` is its captions, kept only when its words differ from another take's. */
export type Take = Way & Pick<Sound, "by" | "character" | "media" | "from" | "to" | "speed" | "said" | "words"> & { shown?: Text[] };
export type Tongue = Language | "own";
/** One language of the video: its voices and captions, and the cut they were made for. */
export type Version = { sounds: Sound[]; captions: Text[]; cut: string };
export type Project = { characters?: import("./character.ts").Character[]; name: string; /** Imported files that were deleted. Kept here so that deleting one can be undone. */ bin?: string[]; /** How the captions are lettered. Without it, the look decides. */ letters?: Lettering; /** The typeface for words on the picture. Without it, each style has its own. */ font?: Font; /** Names and words the captions should spell right. */ names?: string; /** Captions in English letters, the way people type in a chat. */ latin?: boolean; /** Tracks that are hidden or muted, in the preview and in the finished video. */ off?: Partial<Record<Track, true>>; /** The language version on the timeline. "own" is the video's own voice. */ tongue?: Tongue; versions?: Partial<Record<Tongue, Version>>; shape: Shape; look: Look; clips: Clip[]; layers: Layer[]; texts: Text[]; sounds: Sound[] };

export type Track = "title" | "caption" | "layer" | "clip" | "voice" | "music";
/** The project as it is seen and heard, without the tracks that are switched off. The video's own track is muted, not hidden, so nothing moves. */
export function shown(p: Project): Project {
  const { off } = p;
  if (!off || !Object.keys(off).length) return p;
  return {
    ...p, texts: p.texts.filter((t) => !off[t.role]), sounds: p.sounds.filter((s) => !off[s.role]), layers: off.layer ? [] : p.layers,
    clips: off.clip ? p.clips.map((c) => ({ ...c, volume: 0 })) : p.clips,
  };
}
export function switchTrack(p: Project, track: Track): Project {
  const { [track]: was, ...rest } = p.off ?? {};
  return { ...p, off: was ? rest : { ...rest, [track]: true } };
}

export const empty = (): Project => ({ name: "Untitled", letters: "highlight", shape: "tall", look: "plain", clips: [], layers: [], texts: [], sounds: [] });
let count = 0;
export const newId = (kind: string) => `${kind}${Date.now().toString(36).slice(-4)}${(count++).toString(36)}`;

const isLettering = (l: Look | Lettering): l is Lettering => (letterings as readonly string[]).includes(l);
/** How one text is drawn: by its own style, by the captions' lettering, or by the look. */
export function styleFor(p: Project, t: { role: Text["role"]; look?: Look | Lettering }): { letters: Lettering; look?: undefined } | { look: Look; letters?: undefined } {
  const own = t.look ?? (t.role === "caption" ? p.letters : undefined) ?? p.look;
  return isLettering(own) ? { letters: own } : { look: own };
}

export const lengthOf = (c: { from: number; to: number; speed: number }) => (c.to - c.from) / c.speed;
export const shortest = 0.1;
export const round = (n: number) => Math.round(n * 1000) / 1000;

/** Clips on the main track always touch, so each one starts where the last one ends. */
export function starts(clips: Clip[]): number[] {
  let at = 0;
  return clips.map((c) => { const from = at; at += lengthOf(c); return from; });
}
export const mainLength = (p: Project) => p.clips.reduce((sum, c) => sum + lengthOf(c), 0);
export function duration(p: Project): number {
  const rest = [...p.texts.map((t) => t.start + t.length), ...p.layers.map((l) => l.start + lengthOf(l)), ...p.sounds.filter((s) => s.role === "voice" || !p.clips.length).map((s) => s.start + lengthOf(s))];
  return Math.max(mainLength(p), 0, ...rest);
}
export function clipAt(p: Project, at: number): number {
  const all = starts(p.clips);
  return Math.max(0, all.findLastIndex((s) => s <= at + 0.0005));
}

export function find(p: Project, id: string) {
  const n = p.clips.findIndex((c) => c.id === id);
  if (n >= 0) return { kind: "clip" as const, item: p.clips[n], start: starts(p.clips)[n], length: lengthOf(p.clips[n]) };
  const layer = p.layers.find((l) => l.id === id);
  if (layer) return { kind: "layer" as const, item: layer, start: layer.start, length: lengthOf(layer) };
  const text = p.texts.find((t) => t.id === id);
  if (text) return { kind: "text" as const, item: text, start: text.start, length: text.length };
  const sound = p.sounds.find((s) => s.id === id);
  if (sound) return { kind: "sound" as const, item: sound, start: sound.start, length: lengthOf(sound) };
  return null;
}

const smooth = (x: number) => x * x * (3 - 2 * x);
/** Where an item is at a moment, moving smoothly from one keyframe to the next. */
export function placeAt({ place, keys }: Pick<Item, "place" | "keys">, at: number): Place {
  if (!keys.length) return place;
  const next = keys.findIndex((k) => k.at > at);
  if (next === 0) return keys[0];
  if (next < 0) return keys[keys.length - 1];
  const a = keys[next - 1], b = keys[next], t = smooth((at - a.at) / Math.max(0.001, b.at - a.at));
  const mix = (name: keyof Place) => a[name] + (b[name] - a[name]) * t;
  return { x: mix("x"), y: mix("y"), scale: mix("scale"), turn: mix("turn"), fade: mix("fade") };
}

const limits: Record<keyof Place, [number, number]> = { x: [-1.5, 1.5], y: [-1.5, 1.5], scale: [0.05, 6], turn: [-360, 360], fade: [0, 1] };
const clampPlace = (p: Place): Place => Object.fromEntries((Object.keys(limits) as (keyof Place)[]).map((k) => [k, Math.min(limits[k][1], Math.max(limits[k][0], Number.isFinite(p[k]) ? p[k] : still[k]))])) as Place;

/** Moves an item. Once it has keyframes, a change belongs to this moment, like in any animation tool. */
export function put<T extends Item>(item: T, change: Partial<Place>, at: number, key = false): T {
  if (!item.keys.length && !key) return { ...item, place: clampPlace({ ...item.place, ...change }) };
  const now = clampPlace({ ...placeAt(item, at), ...change }), moment = round(Math.max(0, at));
  return { ...item, keys: [...item.keys.filter((k) => Math.abs(k.at - moment) > 0.04), { ...now, at: moment }].sort((a, b) => a.at - b.at) };
}

/** Text, layers and voices belong to the picture under them, so they follow it when clips move, shrink or speed up. Music stays put. */
function carry(before: Project, clips: Clip[]): Project {
  const was = starts(before.clips), is = starts(clips), end = mainLength(before), added = clips.reduce((s, c) => s + lengthOf(c), 0) - end;
  const follow = (at: number) => {
    if (!before.clips.length) return at;
    if (at >= end) return Math.max(0, at + added);
    const n = clipAt(before, at), old = before.clips[n], m = clips.findIndex((c) => c.id === old.id);
    if (m < 0) return at;
    const inside = old.from + (at - was[n]) * old.speed;
    return is[m] + (Math.min(clips[m].to, Math.max(clips[m].from, inside)) - clips[m].from) / clips[m].speed;
  };
  const shift = <T extends { start: number }>(x: T): T => ({ ...x, start: round(follow(x.start)) });
  return { ...before, clips, layers: before.layers.map(shift), texts: before.texts.map(shift), sounds: before.sounds.map((s) => s.role === "music" ? s : shift(s)) };
}

/** A part of a clip, with its keyframes moved along. `a` and `b` are seconds from its start on the timeline. */
function slice<T extends Clip | Layer>(c: T, a: number, b: number): T {
  const keys = c.keys.length ? [{ ...placeAt(c, a), at: 0 }, ...c.keys.filter((k) => k.at > a + 0.04 && k.at < b).map((k) => ({ ...k, at: round(k.at - a) })), ...c.keys.some((k) => k.at >= b) ? [{ ...placeAt(c, b), at: round(b - a) }] : []] : [];
  return { ...c, from: round(c.from + a * c.speed), to: round(c.from + b * c.speed), keys };
}

/** The words said in one part of a voice, so captions still fit after it is cut. */
const saidIn = (s: Sound, a: number, b: number) => s.said === undefined ? {} : { takes: undefined, said: wordsIn(s).filter((w) => (w.start + w.end) / 2 >= a && (w.start + w.end) / 2 < b).map((w) => w.text).join(" ") };

/** Takes a stretch of time out of everything except music, and closes the gap. */
export function cutOut(p: Project, a: number, b: number): Project {
  a = Math.max(0, a); b = Math.min(b, duration(p));
  if (b - a < 0.02) return p;
  const map = (t: number) => t <= a ? t : t >= b ? t - (b - a) : a;
  const clips: Clip[] = [];
  starts(p.clips).forEach((from, n) => {
    const c = p.clips[n], long = lengthOf(c), left = a - from, right = b - from;
    if (right <= 0 || left >= long) { clips.push(c); return; }
    if (left >= shortest) clips.push(slice(c, 0, left));
    if (long - right >= shortest) clips.push({ ...slice(c, right, long), ...left >= shortest ? { id: newId("c"), join: "cut" as const } : {} });
  });
  const pieces = <T extends { id: string; start: number }>(x: T, long: number, part: (from: number, to: number) => T): T[] => {
    const left = a - x.start, right = b - x.start;
    if (right <= 0 || left >= long) return [{ ...x, start: round(map(x.start)) }];
    const out: T[] = [];
    if (left >= shortest) out.push(part(0, left));
    if (long - right >= shortest) out.push({ ...part(right, long), start: round(a), ...left >= shortest ? { id: newId("x") } : {} });
    return out;
  };
  return {
    ...p, clips,
    layers: p.layers.flatMap((l) => pieces(l, lengthOf(l), (from, to) => slice(l, from, to))),
    sounds: p.sounds.flatMap((s) => s.role === "music" ? [s] : pieces(s, lengthOf(s), (from, to) => ({ ...s, ...saidIn(s, from, to), from: round(s.from + from * s.speed), to: round(s.from + to * s.speed) }))),
    texts: p.texts.flatMap((t) => {
      const start = map(t.start), end = map(t.start + t.length);
      if (end - start < shortest) return [];
      const shift = (w: number) => round(map(t.start + w) - start);
      const words = t.words.map((w) => ({ ...w, start: shift(w.start), end: shift(w.end) })).filter((w) => w.end - w.start > 0.02);
      return [{ ...t, start: round(start), length: round(end - start), words, ...t.words.length && words.length < t.words.length && words.length ? { text: words.map((w) => w.text).join(" ") } : {} }];
    }),
  };
}

/** Cuts many stretches, given in the time before any of them was cut. */
export const cutMany = (p: Project, ranges: { from: number; to: number }[]) =>
  [...ranges].sort((a, b) => b.from - a.from).reduce((now, r) => cutOut(now, r.from, r.to), p);

/** Cuts one item in two. Without an id, the clip on the main track. */
export function split(p: Project, at: number, id?: string): Project {
  const hit = id ? find(p, id) : p.clips.length ? find(p, p.clips[clipAt(p, at)].id) : null;
  if (!hit) return p;
  const inside = at - hit.start;
  if (inside < shortest || hit.length - inside < shortest) return p;
  if (hit.kind === "clip") return { ...p, clips: p.clips.flatMap((c) => c.id !== hit.item.id ? [c] : [slice(c, 0, inside), { ...slice(c, inside, hit.length), id: newId("c"), join: "cut" as const }]) };
  if (hit.kind === "layer") return { ...p, layers: p.layers.flatMap((c) => c.id !== hit.item.id ? [c] : [slice(c, 0, inside), { ...slice(c, inside, hit.length), id: newId("l"), start: round(at) }]) };
  if (hit.kind === "sound") return { ...p, sounds: p.sounds.flatMap((s) => { if (s.id !== hit.item.id) return [s]; const mid = round(s.from + inside * s.speed); return [{ ...s, ...saidIn(s, 0, inside), to: mid }, { ...s, ...saidIn(s, inside, hit.length), id: newId("s"), from: mid, start: round(at) }]; }) };
  return {
    ...p, texts: p.texts.flatMap((t) => {
      if (t.id !== hit.item.id) return [t];
      if (!t.words.length) return [{ ...t, length: round(inside) }, { ...t, id: newId("t"), start: round(at), length: round(t.length - inside), keys: [] }];
      const first = t.words.filter((w) => w.start < inside), second = t.words.filter((w) => w.start >= inside);
      if (!first.length || !second.length) return [t];
      const say = (w: Word[]) => w.map((x) => x.text).join(" ");
      return [{ ...t, text: say(first), words: first, length: round(inside) }, { ...t, id: newId("t"), text: say(second), start: round(at), length: round(t.length - inside), keys: [], words: second.map((w) => ({ ...w, start: round(w.start - inside), end: round(w.end - inside) })) }];
    }),
  };
}

export function remove(p: Project, id: string): Project {
  const hit = find(p, id);
  if (!hit) return p;
  if (hit.kind === "clip") {
    if (p.clips.length > 1) return cutOut(p, hit.start, hit.start + hit.length);
    return { ...p, clips: [] };
  }
  return { ...p, layers: p.layers.filter((x) => x.id !== id), texts: p.texts.filter((x) => x.id !== id), sounds: p.sounds.filter((x) => x.id !== id) };
}

/** Deletes an imported file, wherever it is used. Captions and new voices made for a video go with it, and titles, music and other files stay. */
export function removeMedia(p: Project, media: string): Project {
  const left: Project = { ...p, layers: p.layers.filter((l) => l.media !== media), sounds: p.sounds.filter((s) => s.media !== media), bin: [...new Set([...p.bin ?? [], media])] };
  const gone = p.clips.filter((c) => c.media === media);
  if (gone.length < p.clips.length) return gone.reduce((now, c) => remove(now, c.id), left);
  if (!gone.length) return left;
  return { ...left, clips: [], texts: p.texts.filter((t) => t.role !== "caption"), sounds: left.sounds.filter((s) => !stands(s)), versions: undefined, tongue: undefined };
}

/** A second one, right after the first. */
export function duplicate(p: Project, id: string): { project: Project; id: string } {
  const hit = find(p, id);
  if (!hit) return { project: p, id };
  const next = newId(id[0]), start = round(hit.start + hit.length);
  if (hit.kind === "clip") return { id: next, project: insert(p, { ...hit.item, id: next, join: "cut" }, p.clips.findIndex((c) => c.id === id) + 1) };
  if (hit.kind === "layer") return { id: next, project: { ...p, layers: [...p.layers, { ...hit.item, id: next, start }] } };
  if (hit.kind === "text") return { id: next, project: { ...p, texts: [...p.texts, { ...hit.item, id: next, start }] } };
  return { id: next, project: { ...p, sounds: [...p.sounds, { ...hit.item, id: next, start, before: 0, after: 0 }] } };
}

/** Every place a cut, or the edge of the project, falls. */
export const cutsOf = (p: Project): number[] => [...new Set([0, ...starts(p.clips), mainLength(p), duration(p)].map(round))].sort((a, b) => a - b);

/** Hours, minutes, seconds and frames, the way editors count. */
export function timecode(seconds: number, rate = 30): string {
  const frames = Math.floor(seconds * rate + 0.01), two = (n: number) => String(n).padStart(2, "0");
  return [frames / rate / 3600, (frames / rate / 60) % 60, (frames / rate) % 60, frames % rate].map((n) => two(Math.floor(n))).join(":");
}

/** Puts a clip somewhere else in the order. */
export function reorder(p: Project, id: string, to: number): Project {
  const clip = p.clips.find((c) => c.id === id);
  if (!clip) return p;
  const rest = p.clips.filter((c) => c.id !== id);
  return carry(p, [...rest.slice(0, to), clip, ...rest.slice(Math.max(0, to))]);
}

export function insert(p: Project, clip: Clip, at = p.clips.length): Project {
  if (!p.clips.length) return { ...p, clips: [clip] };
  return carry(p, [...p.clips.slice(0, at), clip, ...p.clips.slice(at)]);
}

/** Moves the start or end of an item to a moment on the timeline. `room` is how long its file is. */
export function trim(p: Project, id: string, side: "start" | "end", at: number, room = Infinity): Project {
  const hit = find(p, id);
  if (!hit) return p;
  const end = hit.start + hit.length;
  if (hit.kind === "text") {
    const start = side === "start" ? Math.min(Math.max(0, at), end - shortest) : hit.start, stop = side === "end" ? Math.max(at, hit.start + shortest) : end;
    return { ...p, texts: p.texts.map((t) => t.id === id ? { ...t, start: round(start), length: round(stop - start), words: t.words.map((w) => ({ ...w, start: round(w.start + hit.start - start), end: round(w.end + hit.start - start) })) } : t) };
  }
  const c = hit.item;
  const from = side === "start" ? Math.min(c.to - shortest * c.speed, Math.max(0, c.from + (at - hit.start) * c.speed)) : c.from;
  const to = side === "end" ? Math.max(c.from + shortest * c.speed, Math.min(room, c.from + (at - hit.start) * c.speed)) : c.to;
  const next = { from: round(from), to: round(to) };
  if (hit.kind === "clip") return carry(p, p.clips.map((x) => x.id === id ? { ...x, ...next } : x));
  const start = round(Math.max(0, hit.start + (from - c.from) / c.speed));
  if (hit.kind === "layer") return { ...p, layers: p.layers.map((x) => x.id === id ? { ...x, ...next, start } : x) };
  return { ...p, sounds: p.sounds.map((x) => x.id === id ? { ...x, ...next, start } : x) };
}

/** Changes anything about an item. A new speed keeps the same pictures, so what follows moves up or back. */
export function change(p: Project, id: string, next: Record<string, unknown>): Project {
  const apply = <T extends { id: string }>(x: T): T => x.id === id ? { ...x, ...next } : x;
  if (p.clips.some((c) => c.id === id)) return "speed" in next ? carry(p, p.clips.map(apply)) : { ...p, clips: p.clips.map(apply) };
  if ("text" in next) {
    // A word that is only spelled differently keeps its time. When words are added or taken out, they share the line's time.
    const now = String(next.text).split(/\s+/).filter(Boolean);
    return { ...p, texts: p.texts.map((t) => t.id === id ? { ...t, ...next, words: !t.words.length ? [] : now.length === t.words.length ? t.words.map((w, i) => ({ ...w, text: now[i] })) : evenly(String(next.text), t.length) } : t) };
  }
  return { ...p, layers: p.layers.map(apply), texts: p.texts.map(apply), sounds: p.sounds.map(apply) };
}

export function place(p: Project, id: string, next: Partial<Place>, at: number, key = false): Project {
  const hit = find(p, id);
  if (!hit || hit.kind === "sound") return p;
  const apply = <T extends Item>(x: T): T => x.id === id ? put(x, next, at - hit.start, key) : x;
  return { ...p, clips: p.clips.map(apply), layers: p.layers.map(apply), texts: p.texts.map(apply) };
}

/** Shares a stretch of time between words by their length. */
export function evenly(text: string, seconds: number): Word[] {
  const words = text.split(/\s+/).filter(Boolean), all = words.reduce((s, w) => s + w.length + 1, 0);
  let at = 0;
  return words.map((w) => { const start = at; at += ((w.length + 1) / all) * seconds; return { text: w, start: round(start), end: round(at) }; });
}

/** What a voice we made says, timed from its own start on the timeline. */
export const wordsIn = (s: Sound): Word[] => !s.words ? evenly(s.said ?? "", lengthOf(s)) :
  s.words.filter((w) => (w.start + w.end) / 2 >= s.from && (w.start + w.end) / 2 < s.to).map((w) => ({ text: w.text, start: round(Math.max(0, w.start - s.from) / s.speed), end: round((Math.min(s.to, w.end) - s.from) / s.speed) }));

/** Words heard in the files, placed on the timeline. Cuts, order and speed are already taken into account. */
export function heardOn(p: Project, heard: Record<string, Word[]>): (Word & { clip: string })[] {
  return starts(p.clips).flatMap((start, n) => {
    const c = p.clips[n];
    return (heard[c.media] ?? []).filter((w) => (w.start + w.end) / 2 >= c.from && (w.start + w.end) / 2 < c.to)
      .map((w) => ({ clip: c.id, text: w.text, start: round(start + (Math.max(c.from, w.start) - c.from) / c.speed), end: round(start + (Math.min(c.to, w.end) - c.from) / c.speed) }));
  });
}

/** Every word that can be heard: the video's own, except where a new voice replaces it, and the voices added on top. */
export function speech(p: Project, heard: Record<string, Word[]>): Word[] {
  const voices = p.sounds.filter((s) => s.role === "voice" && s.volume > 0), hush = voices.filter((s) => s.before || s.after);
  const off = new Set(p.clips.filter((c) => c.volume === 0).map((c) => c.id));
  const own = heardOn(p, heard).filter((w) => !off.has(w.clip) && !hush.some((s) => (w.start + w.end) / 2 > s.start - s.before && (w.start + w.end) / 2 < s.start + lengthOf(s) + s.after));
  const added = voices.flatMap((s) => wordsIn(s).map((w) => ({ text: w.text, start: round(w.start + s.start), end: round(w.end + s.start) })));
  return [...own.map(({ text, start, end }) => ({ text, start, end })), ...added].sort((a, b) => a.start - b.start);
}

/** The silences between words, with a breath left on each side. */
export function pauses(words: Word[], seconds: number, longest = 0.5, breath = 0.12): { from: number; to: number }[] {
  if (!words.length) return [];
  const out: { from: number; to: number }[] = [];
  let last = 0, sound = false;
  for (const w of [...words, { text: "", start: seconds, end: seconds }]) {
    // Footage and recordings, written as "…", begin and end exactly where they do.
    if (w.start - last > longest) out.push({ from: last ? last + (sound ? 0 : breath) : 0, to: w.text ? w.start - (w.text === "…" ? 0 : breath) : seconds });
    if (w.end > last) { last = w.end; sound = w.text === "…"; }
  }
  // The last word keeps a little more air, so the video doesn't stop on it.
  const end = out.at(-1);
  if (end && end.to === seconds) { end.from = Math.min(seconds, end.from + 0.3); if (seconds - end.from < 0.2) out.pop(); }
  return out.filter((r) => r.to - r.from > 0.05);
}

/** Takes out the long silences around speech. A clip where nobody ever speaks is footage, not a pause, so it stays. */
export function tighten(p: Project, heard: Record<string, Word[]>): Project {
  const spans = [...p.sounds.filter((s) => s.role === "voice" && !s.said).map((s) => ({ start: s.start, length: lengthOf(s) })), ...starts(p.clips).flatMap((start, n) => heard[p.clips[n].media]?.length ? [] : [{ start, length: lengthOf(p.clips[n]) }])];
  const words = [...speech(p, heard), ...spans.map((s) => ({ text: "…", start: s.start, end: s.start + s.length }))].sort((a, b) => a.start - b.start);
  const next = cutMany(p, pauses(words, mainLength(p))), said = speech(next, heard), begins = starts(next.clips);
  // Cuts that meet a pause can leave a flash of picture with nothing said in it.
  const flashes = next.clips.flatMap((c, n) => {
    const from = begins[n], to = from + lengthOf(c);
    return to - from < 0.3 && heard[c.media]?.length && !said.some((w) => w.start < to - 0.02 && w.end > from + 0.02) ? [{ from, to }] : [];
  });
  return flashes.length && flashes.length < next.clips.length ? cutMany(next, flashes) : next;
}

const sentenceEnd = /[.!?।॥۔؟᱾᱿꯫]["'”’]?$/u;
/** Sounds people make while thinking. They are heard, but nobody wants to read them. */
const filler = /^(?:u+h+|u+m+|e+r+m*|h+m+|అహ్|ఆఁ|ఉమ్|अह+|अं|उम+|हम्म|ம்ம்|ஆஹ்)$/iu;
export const readable = (words: Word[]): Word[] => words.filter((w) => !filler.test(w.text.replace(/[.,…!?-]+/gu, "")));

/** The shortest time a caption stays, the letters a second people can read, and how long it lingers after the voice. Netflix asks for the same three. */
export const least = 0.84, readableSpeed = 20, linger = 0.5;

/**
 * Turns timed words into short captions. Of all the ways to cut a sentence, it takes the one that breaks at pauses and
 * commas, keeps phrases whole, and gives every caption about the same length and enough time to be read.
 * `cuts` are the moments the picture changes. A caption ends on one rather than just after it.
 */
export function captionsFrom(words: Word[], language: Drawn, room = 22, cuts: number[] = []): Text[] {
  const sizes = words.map((w) => roomOf(w.text)), count = words.length, best = new Array<number>(count + 1).fill(Infinity), from = new Array<number>(count + 1).fill(0);
  const quiet = (i: number) => (words[i] ? words[i].start - words[i - 1].end : Infinity);
  best[0] = 0;
  for (let i = 0; i < count; i++) {
    // What a break in front of word `i` costs. A real pause always breaks.
    const last = words[i - 1]?.text ?? "", gap = i ? quiet(i) : 0;
    const cut = !i ? 0 : gap > 0.45 ? 0 : (sentenceEnd.test(last) ? -8 : /[,;:،]$/u.test(last) ? -3 : 0) - Math.min(4, gap * 12) + (joined(last, words[i].text) ? 7 : 0) + 1;
    let size = -1;
    for (let n = i + 1; n <= count; n++) {
      if (n > i + 1 && quiet(n - 1) > 0.45) break;
      size += sizes[n - 1] + 1;
      if (size > room && n > i + 1) break;
      // The time it can stay: until the next word, or a moment after the last one.
      const time = Math.min(words[n]?.start ?? Infinity, words[n - 1].end + linger) - words[i].start, alone = n < count && quiet(n) > 0.45 && i > 0 && gap > 0.45;
      const cost = best[i] + cut + ((room * 0.72 - Math.min(size, room)) / room) ** 2 * 7 + (n === i + 1 && !alone ? 5 : 0) + Math.max(0, least - time) * 14 + Math.max(0, size / Math.max(0.1, time) - readableSpeed) * 0.5;
      if (cost < best[n]) { best[n] = cost; from[n] = i; }
    }
  }
  const rows: Word[][] = [];
  for (let n = count; n > 0; n = from[n]) rows.unshift(words.slice(from[n], n));
  return rows.map((row, i) => {
    const start = row[0].start, said = row.at(-1)!.end, next = rows[i + 1]?.[0].start ?? Infinity, need = start + Math.max(least, row.reduce((sum, w) => sum + roomOf(w.text) + 1, -1) / readableSpeed);
    let end = Math.max(said + linger, need);
    const change = cuts.find((c) => c > said - 0.05 && c >= start + least && Math.abs(c - end) < 0.5);
    if (change !== undefined) end = change;
    // A short gap would only flicker, so the caption stays until the next one.
    if (next - end < 0.5) end = next;
    return {
      id: newId("t"), role: "caption", language, text: row.map((w) => w.text).join(" "), start: round(start), length: round(Math.max(shortest, end - start)),
      words: row.map((w) => ({ text: w.text, start: round(w.start - start), end: round(w.end - start) })), place: still, keys: [],
    };
  });
}
/** The moments the picture changes, for captions to end on. */
export const changes = (p: Project) => starts(p.clips).slice(1);
export const setCaptions = (p: Project, texts: Text[]): Project => ({ ...p, texts: [...p.texts.filter((t) => t.role !== "caption"), ...texts] });

/** A voice that stands in for the speaker, not one added on top. */
export const stands = (s: Sound) => s.ai && s.before > 0;
const cutOf = (p: Project) => JSON.stringify(p.clips.map((c) => [c.media, c.from, c.to, c.speed]));
/** Projects from before versions existed don't say which language they were given, so the letters do. */
export const tongueOf = (p: Project): Tongue => p.tongue ?? (p.sounds.some(stands) ? scriptOf(p.sounds.find(stands)!.said ?? "", "te-IN") : "own");
/** Puts the version on the timeline away as it is now, so changes made to it aren't lost. */
export const keepVersion = (p: Project): Project => ({ ...p, versions: { ...p.versions, [tongueOf(p)]: { sounds: p.sounds.filter(stands), captions: p.texts.filter((t) => t.role === "caption"), cut: cutOf(p) } } });
export function showVersion(p: Project, tongue: Tongue): Project {
  const kept = keepVersion(p), v = kept.versions![tongue] ?? (tongue === "own" ? { sounds: [], captions: [], cut: "" } : undefined);
  return v ? setCaptions({ ...kept, tongue, sounds: [...kept.sounds.filter((s) => !stands(s)), ...v.sounds] }, v.captions) : p;
}
/** False when clips were cut or moved after this version was made, so its voice would no longer fit. */
/** The lines a voice says, in order. */
export const linesOf = (p: Project) => p.sounds.filter((s) => s.ai && s.said).sort((a, b) => a.start - b.start);
const takeOf = ({ by, character, media, from, to, speed, said, words, emotion, delivery, sound, backup }: Sound): Take => ({ by, character, media, from, to, speed, said, words, emotion, delivery, sound, backup });
export const takesOf = (s: Sound): Take[] => s.takes ?? [takeOf(s)];
export const takeNow = (s: Sound) => takesOf(s).findIndex((t) => t.media === s.media);

/** Puts one recording of a line in place of another. Its captions keep their words and look, and move to when they're now said. */
export function putTake(p: Project, id: string, take: Take): Project {
  const s = p.sounds.find((x) => x.id === id);
  if (!s) return p;
  const long = lengthOf(s), end = s.start + long, inside = (t: Text) => t.role === "caption" && t.start >= s.start - 0.15 && t.start < end;
  const shown = p.texts.filter(inside), same = take.said === s.said;
  const known = takesOf(s).map(t => {
    // Older projects stored the actor on the line alone. Snapshot it before recasting.
    const saved = t.by ? t : { ...t, by: s.by, character: s.character };
    return t.media === s.media && !same ? { ...saved, shown } : saved;
  });
  const { shown: kept, ...plain } = take;
  const next: Sound = { ...s, ...plain, character: take.by ? take.character : s.character, sound: take.sound, backup: take.backup, takes: known.some((t) => t.media === take.media) ? known : [...known, take].slice(-8) };
  const now = lengthOf(next);
  // The video's own voice stays off for as long as before.
  if (s.before || s.after) next.after = round(Math.max(0, end + s.after - (s.start + now)));
  let moved: Text[];
  const said = wordsIn(next), counts = shown.map((t) => t.text.split(/\s+/).filter(Boolean)), all = counts.flat();
  if (!same && kept) moved = kept.map((t) => ({ ...t, start: round(s.start + Math.max(0, t.start - s.start)) }));
  else if (all.length === said.length) {
    let at = 0;
    moved = shown.map((t, i) => {
      const words = said.slice(at, at += counts[i].length), start = words[0].start, after = said[at]?.start ?? Infinity;
      return { ...t, start: round(s.start + start), length: round(Math.max(shortest, Math.min(after, words.at(-1)!.end + 0.35) - start)), words: words.map((w, k) => ({ text: counts[i][k], start: round(w.start - start), end: round(w.end - start) })) };
    });
  } else {
    // Captions in another language have other words, so they share the new length the way they shared the old one.
    const by = now / long;
    moved = shown.map((t) => ({ ...t, start: round(s.start + (t.start - s.start) * by), length: round(Math.max(shortest, t.length * by)), words: t.words.map((w) => ({ ...w, start: round(w.start * by), end: round(w.end * by) })) }));
  }
  // A caption gives way to the next line's, so two are never shown at once.
  const others = p.texts.filter((t) => !inside(t)), then = Math.min(Infinity, ...others.filter((t) => t.role === "caption" && t.start >= end - 0.15).map((t) => t.start));
  moved = moved.map((t) => t.start < then && t.start + t.length > then ? { ...t, length: round(Math.max(shortest, then - t.start)) } : t);
  return { ...p, sounds: p.sounds.map((x) => x.id === id ? next : x), texts: [...others, ...moved] };
}
export const versionFits = (p: Project, tongue: Tongue) => tongue === tongueOf(p) || tongue === "own" || p.versions?.[tongue]?.cut === cutOf(p);

/** The parts of a recording with the most speech in them, best first. Long enough to copy a voice from. */
export function voiceParts(words: Word[], longest = 13): { from: number; to: number }[] {
  const all = words.flatMap((w, i) => {
    let last = i;
    while (words[last + 1] && words[last + 1].end - w.start <= longest) last++;
    const from = w.start, to = words[last].end, said = words.slice(i, last + 1).reduce((sum, x) => sum + Math.min(0.9, x.end - x.start), 0);
    return to - from >= 6 && said / (to - from) > 0.5 ? [{ from, to, said }] : [];
  }).sort((a, b) => b.said - a.said);
  const best: typeof all = [];
  for (const part of all) if (best.length < 4 && best.every((b) => part.from >= b.to || part.to <= b.from)) best.push(part);
  return best.map(({ from, to }) => ({ from: round(Math.max(0, from - 0.1)), to: round(to + 0.15) }));
}

/** The language whose letters most words use, among those given. */
function lettersOf<L extends Drawn>(text: string, normal: L, among: L[]): L {
  // A name such as AI in a Telugu line doesn't make it English, so the letters most words use decide.
  const words = text.split(/\s+/), count = (l: L) => words.filter((w) => drawings[l].script.test(w)).length;
  return among.reduce((best, l) => count(l) > count(best) ? l : best, normal);
}
export const scriptOf = (text: string, normal: Language): Language => lettersOf(text, normal, Object.keys(languages) as Language[]);
/** The same for words on the picture, which can use letters no voice reads. */
export const drawnOf = (text: string, normal: Drawn): Drawn => lettersOf(text, normal, Object.keys(drawings) as Drawn[]);
export const newClip = (media: string, seconds: number, image: boolean): Clip =>
  ({ id: newId("c"), media, from: 0, to: round(image ? 3 : seconds), speed: 1, volume: 1, motion: image ? "push" : "none", join: "cut", grade: "none", whole: false, place: still, keys: [] });
