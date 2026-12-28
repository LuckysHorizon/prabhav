import { z } from "zod";
import { deliveries, emotions, languageCodes, sounds, type CueSound, type Emotion } from "./types.ts";

/** Everything Saaras understands. A video in any of these can get a new voice in any language in types.ts. */
export const heardIn = {
  "te-IN": "Telugu", "hi-IN": "Hindi", "ta-IN": "Tamil", "en-IN": "English", "bn-IN": "Bengali", "mr-IN": "Marathi",
  "gu-IN": "Gujarati", "kn-IN": "Kannada", "ml-IN": "Malayalam", "pa-IN": "Punjabi", "od-IN": "Odia",
  "as-IN": "Assamese", "ur-IN": "Urdu", "ne-IN": "Nepali", "kok-IN": "Konkani", "ks-IN": "Kashmiri", "sd-IN": "Sindhi",
  "sa-IN": "Sanskrit", "sat-IN": "Santali", "mni-IN": "Manipuri", "brx-IN": "Bodo", "mai-IN": "Maithili", "doi-IN": "Dogri",
} as const;
export type Heard = keyof typeof heardIn;
export const heardCodes = Object.keys(heardIn) as [Heard, ...Heard[]];

export const longest = 90, mostLines = 40;

/** `who` is 0 for the first person who speaks and 1 for the second. It is left out when there is only one. */
export type Who = 0 | 1;
export type Word = { text: string; start: number; end: number; who?: Who };
/** One sentence, and when the person in the video says it. */
export type Said = { text: string; from: number; to: number; who?: Who };
export type Spoken = { text: string; emotion: Emotion; sound?: CueSound };

/** Names to spell right, from a header, since the body is the sound. Saaras takes up to 50, of 64 letters each. */
export function namesIn(header: string | null): string[] {
  let text = "";
  try { text = decodeURIComponent((header ?? "").slice(0, 4000)); } catch { /* Not ours. */ }
  return splitNames(text);
}
export const splitNames = (text: string) => [...new Set(text.split(/[,;\n]+/).map((n) => n.replace(/[<>{}[\]"]/g, "").trim()).filter((n) => n.length > 1 && n.length <= 64))].slice(0, 50);

const text = z.string().trim().min(1).max(300);
export const wordsInput = z.object({
  shorten: z.boolean().optional(),
  lines: z.array(z.object({ text, seconds: z.number().min(0.1).max(longest), who: z.union([z.literal(0), z.literal(1)]).optional() })).min(1).max(mostLines),
  from: z.enum(heardCodes).optional(),
  to: z.enum(languageCodes),
  speaker: z.enum(["man", "woman"]),
  /** The second person's new voice, when two people talk. */
  second: z.enum(["man", "woman"]).optional(),
});
export type WordsInput = z.infer<typeof wordsInput>;

/** The voice takes about 500 letters at a time, and its own marks need some of them. */
export const mostLetters = 420;
const toSay = {
  lines: z.array(z.object({ text, emotion: z.enum(emotions), sound: z.enum(sounds).optional() })).min(1).max(12),
  language: z.enum(languageCodes),
  speaker: z.enum(["man", "woman"]),
  /** How fast, when someone directs a line. */
  delivery: z.enum(deliveries).default("open"),
};
const fits = (v: { lines: { text: string }[] }) => v.lines.length === 1 || v.lines.reduce((sum, l) => sum + l.text.length, 0) <= mostLetters;
export const narrations = ["neutral", "warm", "energetic"] as const;
export type Narration = typeof narrations[number];
export const voiceInput = z.object({ ...toSay, narration: z.enum(narrations).optional(), voice: z.string().max(60) }).refine(fits);
/** The same for a visitor's own voice. `clean` takes music and noise out of a clip that came from a video. */
export const ownInput = z.object({ ...toSay, clean: z.boolean() }).refine(fits);

const ends = /[.!?।॥۔؟]["'”’]?$/u;

/** Groups timed words into sentences. A long pause ends one too, and a very long sentence is split at a comma. */
export function toLines(words: Word[]): Said[] {
  const lines: Said[] = [];
  let open: Word[] = [];
  const close = () => {
    if (open.length) lines.push({ text: open.map((w) => w.text).join(" ").slice(0, 300), from: open[0].start, to: open.at(-1)!.end, ...open[0].who !== undefined && { who: open[0].who } });
    open = [];
  };
  words.forEach((word, i) => {
    open.push(word);
    const next = words[i + 1], letters = open.reduce((sum, w) => sum + w.text.length + 1, 0);
    const pause = next ? next.start - word.end : 0;
    if (ends.test(word.text) || (next && next.who !== word.who) || pause > 0.7 || letters > 160 || (letters > 80 && (/[,;:،]$/u.test(word.text) || pause > 0.3))) close();
  });
  close();
  // One stray word reads better with its neighbour.
  const joined: Said[] = [];
  for (const line of lines) {
    const before = joined.at(-1);
    if (before && before.who === line.who && !line.text.includes(" ") && line.from - before.to < 0.4 && before.text.length < 120) {
      before.text += ` ${line.text}`;
      before.to = line.to;
    } else joined.push({ ...line });
  }
  while (joined.length > mostLines) {
    const [a, b] = joined.splice(-2);
    joined.push({ text: `${a.text} ${b.text}`.slice(0, 300), from: a.from, to: b.to, ...a.who !== undefined && { who: a.who } });
  }
  return joined;
}

/**
 * Gives every word to one of the two people who speak most. A word nobody was heard on goes to whoever spoke last.
 * Null when only one person is heard, or the second says too little to be sure of.
 */
export function shareOut(words: Word[], turns: { speaker_id: string; start_time_seconds: number; end_time_seconds: number }[]): Word[] | null {
  const long = new Map<string, number>();
  for (const t of turns) long.set(t.speaker_id, (long.get(t.speaker_id) ?? 0) + t.end_time_seconds - t.start_time_seconds);
  const [a, b] = [...long].sort((x, y) => y[1] - x[1]);
  if (!b || b[1] < 0.8) return null;
  const pair = [a[0], b[0]].sort((x, y) => Math.min(...turns.filter((t) => t.speaker_id === x).map((t) => t.start_time_seconds)) - Math.min(...turns.filter((t) => t.speaker_id === y).map((t) => t.start_time_seconds)));
  let last: Who = 0;
  const out = words.map((w) => {
    const time = pair.map((id) => turns.reduce((sum, t) => t.speaker_id === id ? sum + Math.max(0, Math.min(t.end_time_seconds, w.end) - Math.max(t.start_time_seconds, w.start)) : sum, 0));
    if (time[0] !== time[1]) last = time[0] > time[1] ? 0 : 1;
    return { ...w, who: last };
  });
  return new Set(out.map((w) => w.who)).size === 2 ? out : null;
}

/** For words that were typed: shares the video between the sentences by their length. */
export function spread(typed: string, seconds: number): Said[] {
  const parts = typed.split(/\n+|(?<=[.!?।॥۔؟]["'”’]?)\s+/u).map((t) => t.trim()).filter((t) => /[\p{L}\p{N}]/u.test(t)).slice(0, mostLines);
  const all = parts.reduce((sum, p) => sum + p.length, 0);
  const lead = Math.min(0.3, seconds * 0.05), room = seconds - lead * 2;
  let at = lead;
  return parts.map((p) => {
    const from = at;
    at += (p.length / all) * room;
    return { text: p.slice(0, 300), from, to: Math.max(from + 0.1, at - 0.12) };
  });
}

/** Groups lines so that each recording is as long as the voice allows. Fewer recordings means a steadier voice. */
export function batches<T extends { text: string }>(lines: T[]): T[][] {
  const groups: T[][] = [];
  let letters = Infinity;
  for (const line of lines) {
    letters += line.text.length;
    if (letters > mostLetters || groups.at(-1)!.length >= 12) { groups.push([]); letters = line.text.length; }
    groups.at(-1)!.push(line);
  }
  return groups;
}

const plain = (t: string) => [...t.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "")];

/**
 * Finds where each line ends in a recording, by matching what was heard with what was asked for.
 * Mishearings and numbers written as figures don't matter, because the letters around them still match.
 */
export function match(lines: string[], heard: Word[]): { from: number; to: number }[] | null {
  const wanted = lines.flatMap((l, i) => plain(l).map((c) => ({ c, i })));
  const got = heard.flatMap((w, i) => plain(w.text).map((c) => ({ c, i })));
  if (!wanted.length || !got.length || wanted.length > 1200 || got.length > 2400) return null;
  const wide = got.length + 1;
  const cost = new Uint16Array((wanted.length + 1) * wide);
  for (let j = 0; j < wide; j++) cost[j] = j;
  for (let i = 1; i <= wanted.length; i++) {
    cost[i * wide] = i;
    for (let j = 1; j < wide; j++) {
      const same = wanted[i - 1].c === got[j - 1].c ? 0 : 1;
      cost[i * wide + j] = Math.min(cost[(i - 1) * wide + j - 1] + same, cost[(i - 1) * wide + j] + 1, cost[i * wide + j - 1] + 1);
    }
  }
  if (cost[wanted.length * wide + got.length] > wanted.length * 0.5) return null;
  // How many letters of each heard word belong to each line. The line with most of them gets the word.
  const votes = heard.map(() => new Map<number, number>());
  for (let i = wanted.length, j = got.length; i > 0 && j > 0;) {
    const here = cost[i * wide + j], same = wanted[i - 1].c === got[j - 1].c ? 0 : 1;
    if (cost[(i - 1) * wide + j - 1] + same === here) {
      const vote = votes[got[j - 1].i], line = wanted[i - 1].i;
      vote.set(line, (vote.get(line) ?? 0) + (same ? 0.3 : 1));
      i--; j--;
    } else if (cost[(i - 1) * wide + j] + 1 === here) i--;
    else j--;
  }
  let last = 0;
  const owner = votes.map((v) => { last = Math.max(last, [...v].sort((a, b) => b[1] - a[1])[0]?.[0] ?? last); return last; });
  const spans = lines.map((_, i) => {
    const mine = heard.filter((_, w) => owner[w] === i);
    return mine.length ? { from: mine[0].start, to: mine.at(-1)!.end } : null;
  });
  return spans.every((s) => s !== null) ? spans : null;
}

/** Gives each written word the time it is really said, by following the letters of the words that were heard. */
export function timeWords(text: string, heard: Word[], from: number, to: number): Word[] {
  const size = (w: string) => Math.max(1, plain(w).length), words = text.split(/\s+/).filter(Boolean);
  const mine = heard.filter((w) => (w.start + w.end) / 2 >= from && (w.start + w.end) / 2 <= to);
  const known = mine.length ? mine : [{ text, start: from, end: to }], all = known.reduce((s, w) => s + size(w.text), 0), want = words.reduce((s, w) => s + size(w), 0);
  // How far through the letters a moment is, and back again.
  const at = (part: number, ending: boolean) => {
    let left = part * all;
    for (const w of known) {
      const n = size(w.text);
      if (left < n - 1e-6 || (ending && left <= n + 1e-6)) return w.start + (w.end - w.start) * Math.max(0, left / n);
      left -= n;
    }
    return known.at(-1)!.end;
  };
  // The same number of words almost always means the same words.
  if (words.length === known.length) return words.map((w, i) => ({ text: w, start: known[i].start, end: known[i].end }));
  let done = 0;
  return words.map((w) => { const start = at(done / want, false); done += size(w); return { text: w, start, end: Math.max(start + 0.05, at(done / want, true)) }; });
}

export type Placed = { from: number; to: number; speed: number; late: number };
export const fastest = 1.35;

/**
 * Puts each new line where the old one was. A line that is a little long is said faster, and one that is still too long
 * uses the pause after it. `late` is how far it runs past the moment the next line should begin.
 */
export function place(slots: { from: number; to: number }[], lengths: number[], seconds: number): Placed[] {
  let free = 0;
  return slots.map((slot, i) => {
    const length = lengths[i], end = (slots[i + 1]?.from ?? seconds) - 0.06;
    // A line that would have to be rushed may begin a moment early, if nobody is speaking then.
    const early = Math.min(0.3, Math.max(0, length / 1.12 - (end - slot.from)));
    const from = Math.max(slot.from - early, free, 0);
    const next = Math.max(from + 0.2, end);
    // A gentle push towards the old ending first. More only when the next line is waiting.
    const gentle = Math.min(1.12, Math.max(1, length / Math.max(0.2, slot.to - from)));
    const speed = Math.min(fastest, Math.max(gentle, length / (next - from)));
    const to = from + length / speed;
    free = to + 0.05;
    return { from, to, speed, late: Math.max(0, to - next) };
  });
}

/**
 * Removes the quiet before and after a line. With `pauses`, long pauses inside it are shortened too,
 * which sounds more natural than speaking faster.
 */
export const trim = (sound: Float32Array, hz: number, pauses = false): Float32Array => tidy(sound, hz, pauses).sound;
/** The trimmed sound, and where a moment of the old one is in it. */
function tidy(sound: Float32Array, hz: number, pauses: boolean): { sound: Float32Array; when: (t: number) => number } {
  const step = Math.round(hz * 0.01), count = Math.floor(sound.length / step);
  const loud = Array.from({ length: count }, (_, i) => {
    let most = 0;
    for (let n = i * step; n < (i + 1) * step; n++) most = Math.max(most, Math.abs(sound[n]));
    return most > 0.015;
  });
  const first = loud.indexOf(true), last = loud.lastIndexOf(true);
  if (first < 0) return { sound, when: (t) => t };
  const from = Math.max(0, first - 3), to = Math.min(count, last + 7), keep: number[] = [];
  let still = 0;
  for (let i = from; i < to; i++) {
    still = loud[i] ? 0 : still + 1;
    if (!pauses || still <= 7) { keep.push(i); continue; }
    // Keeps the start and the end of a pause, and drops its middle.
    let rest = i;
    while (rest < to && !loud[rest]) rest++;
    i = Math.max(i, rest - 7) - 1;
    still = -Infinity;
  }
  const out = new Float32Array(keep.length * step);
  keep.forEach((k, i) => out.set(sound.subarray(k * step, (k + 1) * step), i * step));
  return { sound: out, when: (t) => { const n = keep.findIndex((k) => k >= (t * hz) / step - 0.5); return ((n < 0 ? keep.length : n) * step) / hz; } };
}

/** Puts the recorded lines in place, shortening pauses only in the lines that would have to be rushed. */
export function fit(slots: { from: number; to: number }[], clips: { sound: Float32Array; hz: number }[], seconds: number) {
  const put = () => place(slots, sounds.map((s, i) => s.length / clips[i].hz), seconds);
  const tidied = clips.map((c) => tidy(c.sound, c.hz, false)), sounds = tidied.map((t) => t.sound), when = tidied.map((t) => t.when);
  const placed = put();
  placed.forEach((p, i) => { if (p.speed > 1.08) { const again = tidy(sounds[i], clips[i].hz, true), first = when[i]; sounds[i] = again.sound; when[i] = (t) => again.when(first(t)); } });
  return { sounds, when, placed: put() };
}

/** Changes how fast speech goes without changing its pitch, by overlapping short pieces where they match best (WSOLA). */
export function stretch(sound: Float32Array, speed: number, hz: number): Float32Array {
  if (Math.abs(speed - 1) < 0.02 || sound.length < hz * 0.1) return sound;
  const size = Math.round(hz * 0.04), half = size >> 1, reach = Math.round(hz * 0.01);
  const out = new Float32Array(Math.ceil(sound.length / speed) + size);
  const fade = Float32Array.from({ length: half }, (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * i) / half));
  out.set(sound.subarray(0, half));
  let from = 0, to = half;
  for (; ; to += half) {
    // What would come next if nothing were skipped. The new piece should look like it.
    const natural = from + half, ideal = Math.round(to * speed);
    if (natural + half > sound.length || ideal + size + reach > sound.length) break;
    let best = ideal, most = -Infinity;
    for (let at = Math.max(0, ideal - reach); at <= ideal + reach; at += 2) {
      let same = 0, loud = 1e-6;
      for (let i = 0; i < half; i += 3) { same += sound[natural + i] * sound[at + i]; loud += sound[at + i] ** 2; }
      const score = same / Math.sqrt(loud);
      if (score > most) { most = score; best = at; }
    }
    for (let i = 0; i < half; i++) out[to + i] = sound[natural + i] * (1 - fade[i]) + sound[best + i] * fade[i];
    from = best;
  }
  // The very end is played as it is.
  const rest = sound.subarray(Math.min(sound.length, from + half));
  const room = Math.min(rest.length, out.length - to);
  out.set(rest.subarray(0, room), to);
  return out.subarray(0, to + room);
}
