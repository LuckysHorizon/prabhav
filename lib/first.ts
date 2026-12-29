import * as e from "./editor.ts";
import type { Word } from "./revoice.ts";
import type { Shot } from "./templates.ts";
import type { Emotion, Language } from "./types.ts";

/** The first version of someone's video, and the changes a person can switch off again. Nothing here touches the screen. */

/** Fewer words than this is a greeting, or noise that sounded like words. Then we ask what the video is about. */
export const fewestWords = 6;
/** A clip with nobody talking holds attention for about this long. */
export const quietest = 4;

/** Clips where nobody talks are kept short, taken from their middle. With only one clip there's nothing else to show, so it stays whole. */
export function shorten(p: e.Project, heard: Record<string, Word[]>, stills: Set<string> = new Set()): e.Project {
  if (p.clips.length < 2) return p;
  return { ...p, clips: p.clips.map((c) => {
    const long = (c.to - c.from) / c.speed;
    if (heard[c.media]?.length || stills.has(c.media) || long <= quietest) return c;
    const from = e.round(c.from + ((long - quietest) / 2) * c.speed);
    return { ...c, from, to: e.round(from + quietest * c.speed) };
  }) };
}

/** Takes out the quiet: long clips with nobody talking, then the long pauses. Words already on the video move with it. */
export const tidyUp = (p: e.Project, heard: Record<string, Word[]>, stills?: Set<string>): e.Project => e.tighten(shorten(p, heard, stills), heard);

/** Puts back what `tidyUp` took out. Captions, titles and added voices stay with the moment they belonged to. */
export function putBack(p: e.Project, full: e.Clip[]): e.Project {
  const now = e.starts(p.clips), then = e.starts(full), long = e.mainLength(p);
  const map = (at: number) => {
    if (at >= long) return e.mainLength({ ...p, clips: full }) + (at - long);
    const n = e.clipAt(p, at), c = p.clips[n], inside = c.from + (at - now[n]) * c.speed;
    // The same file can be used twice, so the nth use belongs to the nth use.
    const k = full.findIndex((f) => f.media === c.media && inside >= f.from - 0.01 && inside <= f.to + 0.01);
    return k < 0 ? at : then[k] + (inside - full[k].from) / full[k].speed;
  };
  // What was done to the clips since, such as a colour, is kept.
  const like = (f: e.Clip): e.Clip => { const c = p.clips.find((x) => x.media === f.media); return c ? { ...f, speed: c.speed, volume: c.volume, motion: c.motion, join: f.join, grade: c.grade, whole: c.whole, place: c.place } : f; };
  return {
    ...p, clips: full.map(like),
    texts: p.texts.map((t) => {
      const start = map(t.start);
      if (t.role === "title") return { ...t, start: e.round(start) };
      const end = map(Math.max(t.start, t.start + t.length - 0.02)) + 0.02, moved = (w: number) => e.round(Math.max(0, map(t.start + w) - start));
      return { ...t, start: e.round(start), length: e.round(Math.max(e.shortest, end - start)), words: t.words.map((w) => { const from = moved(w.start); return { ...w, start: from, end: e.round(Math.max(from + 0.05, map(Math.max(0, t.start + w.end - 0.01)) - start)) }; }) };
    }),
    sounds: p.sounds.map((s) => s.role === "music" ? s : { ...s, start: e.round(map(s.start)) }),
    layers: p.layers.map((l) => ({ ...l, start: e.round(map(l.start)) })),
  };
}

/** The words at the start. A change of words keeps its place and style. */
export function setHook(p: e.Project, text: string, language: e.Text["language"], id?: string): { project: e.Project; id?: string } {
  const old = p.texts.find((t) => t.id === id && t.role === "title");
  if (!text.trim()) return { project: old ? { ...p, texts: p.texts.filter((t) => t !== old) } : p };
  if (old) return { project: { ...p, texts: p.texts.map((t) => t === old ? { ...t, text, language: e.drawnOf(text, language) } : t) }, id };
  const next: e.Text = { id: e.newId("t"), role: "title", text, language: e.drawnOf(text, language), start: 0, length: e.round(Math.min(3, Math.max(0.5, e.duration(p)))), words: [], place: e.still, keys: [] };
  return { project: { ...p, texts: [...p.texts, next] }, id: next.id };
}

/** When each word of a recorded line is said, going by where the voice is really heard and not only by the letters. `loud` is 1 or 0 for every `step` seconds. */
export function timeline(text: string, from: number, to: number, loud: number[], step: number): Word[] {
  const a = Math.floor(from / step), b = Math.max(a + 1, Math.min(loud.length, Math.ceil(to / step)));
  const heard: number[] = [];
  for (let i = a; i < b; i++) if (loud[i]) heard.push(i * step);
  if (heard.length < 3) return e.evenly(text, to - from).map((w) => ({ ...w, start: e.round(w.start + from), end: e.round(w.end + from) }));
  const spoken = heard.length * step, when = (t: number) => Math.min(to, heard[Math.min(heard.length - 1, Math.max(0, Math.floor(t / step)))]);
  return e.evenly(text, spoken).map((w) => { const start = when(w.start + 0.001); return { text: w.text, start: e.round(start), end: e.round(Math.max(start + 0.05, Math.min(to, when(w.end - 0.001) + step))) }; });
}

/** Where every clip sits in a written and voiced Short, as a project that can be changed like any other. */
export function fromShots(shots: Shot[], media: { id: string; image: boolean }[], voice: { id: string; seconds: number }, lines: { text: string; emotion: Emotion; screen: string; start: number; end: number; words: Word[] }[], by: e.Performer): e.Project {
  const language = by.language as Language;
  const clips = shots.map((s): e.Clip => {
    const m = media[s.clip], long = s.end - s.start, c = e.newClip(m.id, long, m.image);
    return m.image ? { ...c, from: 0, to: e.round(long), volume: 0 } : { ...c, from: e.round(s.from), to: e.round(s.from + long * s.speed), speed: s.speed, volume: 0 };
  });
  const sounds = lines.map((l): e.Sound => ({ id: e.newId("s"), media: voice.id, role: "voice", start: e.round(l.start), from: e.round(l.start), to: e.round(l.end), volume: 1, speed: 1, ai: true, said: l.text, emotion: l.emotion, words: l.words, by, before: 0, after: 0 }));
  const texts = lines.flatMap((l): e.Text[] => l.screen.trim() ? [{ id: e.newId("t"), role: "title", text: l.screen.trim(), language: e.drawnOf(l.screen, language), start: e.round(l.start), length: e.round(Math.max(0.6, Math.min(3, l.end - l.start))), words: [], place: e.still, keys: [] }] : []);
  return { ...e.empty(), clips, sounds, texts, tongue: undefined };
}

/** Four moments to choose a cover from. Never the very first frame, which is often a hand reaching for the phone. */
export function coverTimes(p: e.Project): number[] {
  const long = e.duration(p);
  return [0.12, 0.35, 0.6, 0.85].map((part) => e.round(Math.min(Math.max(0, long - 0.1), long * part)));
}

/** What someone reads out when asked what the video says: its captions if they were corrected, or the words heard. */
export function wordsOf(p: e.Project, heard: Record<string, Word[]>): string {
  const lines = p.texts.filter((t) => t.role === "caption").sort((a, b) => a.start - b.start).map((t) => t.text);
  return (lines.length && !p.latin ? lines : e.readable(e.speech(p, heard)).map((w) => w.text)).join(" ").slice(0, 6000);
}

export const clock = (seconds: number) => { const s = Math.max(0, Math.round(seconds)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/** A length in words, for the list of what was done. */
export const spell = (seconds: number) => { const s = Math.round(seconds); return s < 1 ? "less than a second" : s === 1 ? "1 second" : s < 60 ? `${s} seconds` : `${Math.floor(s / 60)} min ${s % 60 ? `${s % 60} s` : ""}`.trim(); };
