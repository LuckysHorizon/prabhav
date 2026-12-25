import * as e from "../../lib/editor.ts";
import { batches, fit, splitNames, spread, toLines, type Heard, type Said, type Spoken, type Word } from "../../lib/revoice.ts";
import type { Language } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { clipsOf, type Clip } from "../revoice/video.ts";
import { wavOf } from "../studio/record.ts";
import { Stage, type Library } from "./engine.ts";
import { peakStep, soundMedia, type Media } from "./media.ts";

/** Work that needs Sarvam. Only sound and words are sent, never the picture. */
export type Ears = { names?: string; parts: Record<string, Word[]>; spoken: Record<string, string> };
export type Voice = { language: Language; speaker: "man" | "woman"; voice?: string };

export async function send<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(path, { method: "POST", ...init });
  const reply = await response.json().catch(() => null);
  if (!response.ok || !reply) throw Object.assign(new Error(reply?.error ?? "Something went wrong on our side. Try again."), { status: response.status });
  return reply;
}
export const json = (body: unknown, signal: AbortSignal): RequestInit => ({ body: JSON.stringify(body), headers: { "Content-Type": "application/json" }, signal });

/** Long files are heard in parts, split where they are quietest. */
function partsOf(m: Media) {
  const parts: { from: number; to: number }[] = [];
  let from = 0;
  while (m.seconds - from > 88) {
    let best = from + 80, least = Infinity;
    for (let i = Math.floor((from + 66) / peakStep); i < (from + 86) / peakStep; i++) if ((m.peaks[i] ?? 1) < least) { least = m.peaks[i] ?? 1; best = i * peakStep; }
    parts.push({ from, to: best });
    from = best;
  }
  return [...parts, { from, to: m.seconds }];
}

/** The heard words by file. */
export function heardOf(ears: Ears): Record<string, Word[]> {
  const out: Record<string, Word[]> = {};
  for (const [key, words] of Object.entries(ears.parts)) (out[key.split("#")[0]] ??= []).push(...words);
  for (const words of Object.values(out)) words.sort((a, b) => a.start - b.start);
  return out;
}

/** Listens to the parts of the files that are used and haven't been heard yet. */
export async function hear(p: e.Project, library: Library, ears: Ears, signal: AbortSignal): Promise<Ears> {
  // Other names to listen for can change every word, so the files are heard again.
  const names = splitNames(p.names ?? "").join(", ");
  let next: Ears = names === (ears.names ?? "") ? ears : { parts: {}, spoken: {}, names };
  for (const id of new Set(p.clips.map((c) => c.media))) {
    const media = library.get(id), used = p.clips.filter((c) => c.media === id && c.volume > 0);
    if (!media || !used.length) continue;
    const all = partsOf(media);
    for (let n = 0; n < all.length; n++) {
      const part = all[n], key = `${id}#${n}`;
      if (next.parts[key] || !used.some((c) => c.from < part.to && c.to > part.from)) continue;
      const loud = media.buffer && part.to - part.from >= 0.4 && media.peaks.slice(Math.floor(part.from / peakStep), Math.ceil(part.to / peakStep)).some((v) => v > 0.01);
      let words: Word[] = [];
      if (loud) {
        const hz = 16000, mix = new OfflineAudioContext(1, Math.ceil((part.to - part.from) * hz), hz), source = mix.createBufferSource();
        source.buffer = media.buffer;
        source.connect(mix.destination);
        source.start(0, part.from, part.to - part.from);
        const body = wavOf((await mix.startRendering()).getChannelData(0), hz);
        try {
          const reply = await send<{ words: Word[]; language: Heard | null }>("/api/revoice/hear", { body, headers: { "Content-Type": "audio/wav", ...names ? { "X-Names": encodeURIComponent(names) } : {} }, signal });
          words = reply.words.map((w) => ({ text: w.text, start: w.start + part.from, end: w.end + part.from }));
          if (reply.language) next = { ...next, spoken: { ...next.spoken, [id]: reply.language } };
        } catch (error) {
          // Music and street noise have no words, and that is a fine answer.
          if ((error as { status?: number }).status !== 422) throw error;
        }
      }
      next = { ...next, parts: { ...next.parts, [key]: words } };
    }
  }
  return next;
}

/** Which of our voices sits closer to the speaker's, going by how high theirs is. Worked out here, from the sound alone. */
export function speakerOf(p: e.Project, library: Library, ears: Ears): "man" | "woman" {
  const heard = heardOf(ears), highs: number[] = [];
  for (const id of new Set(p.clips.map((c) => c.media))) {
    const buffer = library.get(id)?.buffer, words = heard[id] ?? [];
    if (!buffer) continue;
    const data = buffer.getChannelData(0), step = Math.max(1, Math.round(buffer.sampleRate / 8000)), hz = buffer.sampleRate / step, size = Math.round(hz * 0.04);
    for (const w of words.slice(0, 80)) {
      const at = Math.round(((w.start + w.end) / 2) * buffer.sampleRate), sound = Float32Array.from({ length: size * 2 }, (_, i) => data[at + i * step] ?? 0), scores: number[] = [];
      for (let lag = Math.floor(hz / 350); lag <= hz / 70; lag++) {
        let same = 0, a = 1e-6, b = 1e-6;
        for (let i = 0; i < size; i++) { same += sound[i] * sound[i + lag]; a += sound[i] ** 2; b += sound[i + lag] ** 2; }
        scores.push(same / Math.sqrt(a * b));
      }
      const most = Math.max(...scores);
      // The first strong match is the true pitch. Later ones are its multiples.
      const first = scores.findIndex((s, i) => s > most * 0.9 && s >= (scores[i + 1] ?? -1) && s >= (scores[i - 1] ?? -1));
      if (most > 0.6 && first >= 0) highs.push(hz / (Math.floor(hz / 350) + first));
    }
  }
  highs.sort((a, b) => a - b);
  return highs.length > 2 && highs[highs.length >> 1] < 165 ? "man" : "woman";
}

export const spokenIn = (p: e.Project, ears: Ears): Heard | undefined => p.clips.map((c) => ears.spoken[c.media]).find(Boolean) as Heard | undefined;
export const nobody = "Nobody speaks in this video. Give it a script instead, in Captions.";

/** Sentences, in groups small enough for one request. */
function sentences(words: Word[]): Said[][] {
  const groups: Word[][] = [[]];
  for (const w of words) {
    const open = groups.at(-1)!;
    if (open.length && w.start - open[0].start > 70 && w.start - open.at(-1)!.end > 0.25) groups.push([w]); else open.push(w);
  }
  return groups.filter((g) => g.length).map(toLines);
}
async function rewrite(groups: Said[][], from: Heard | undefined, to: Language, speaker: "man" | "woman", signal: AbortSignal) {
  const lines: Spoken[] = [];
  for (const g of groups) lines.push(...(await send<{ lines: Spoken[] }>("/api/revoice/words", json({ lines: g.map((l) => ({ text: l.text, seconds: Math.min(90, Math.max(0.1, l.to - l.from)) })), from, to, speaker }, signal))).lines);
  return lines;
}
const roomFor = (p: e.Project) => (p.shape === "wide" ? 36 : 26);
const timed = (text: string, from: number, to: number) => e.evenly(text, to - from).map((w) => ({ text: w.text, start: w.start + from, end: w.end + from }));

export async function caption(p: e.Project, ears: Ears, language: Language | undefined, signal: AbortSignal): Promise<e.Project> {
  let words = e.readable(e.speech(p, heardOf(ears)));
  if (!words.length) throw new Error(nobody);
  const all = words.map((w) => w.text).join(" "), heard = spokenIn(p, ears), voiced = p.sounds.some((s) => s.ai && s.said);
  const now = e.scriptOf(all, (heard ?? "en-IN") in voices ? (heard ?? "en-IN") as Language : "en-IN");
  // The same letters can be two languages, so what was heard decides, unless a new voice has replaced it.
  if (language && language !== now) {
    const groups = sentences(words), lines = await rewrite(groups, voiced ? now : heard, language, "man", signal), said = groups.flat();
    words = lines.flatMap((l, i) => timed(l.text, said[i].from, said[i].to));
  }
  return e.setCaptions(p, e.captionsFrom(words, language ?? now, roomFor(p)));
}

type Voiced = Clip & { words: Word[] };
const made = new Map<string, Promise<Voiced[]>>();
/** Voices made on this page, so the same words are never paid for twice. */
function voiced(lines: Spoken[], { language, speaker, voice }: Voice, signal: AbortSignal): Promise<Voiced[]> {
  const body = JSON.stringify({ lines, language, speaker, voice: voice ?? voices[language][speaker][0].id }), known = made.get(body);
  if (known) return known;
  const making = (async () => {
    const response = await fetch("/api/revoice/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body, signal });
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "The voice couldn't be made. Try again.");
    const spans = (response.headers.get("X-Lines") ?? "").split(",").map((s) => { const [from, to] = s.split("-").map(Number); return { from, to }; });
    const times = (response.headers.get("X-Words") ?? "").split(";").map((l) => l.split(",").map((s) => s.split("-").map(Number)));
    return (await clipsOf(await response.blob(), spans)).map((clip, i) => {
      const texts = lines[i].text.split(/\s+/).filter(Boolean), known = times[i]?.length === texts.length;
      return { ...clip, words: known ? texts.map((text, k) => ({ text, start: times[i][k][0] - spans[i].from, end: times[i][k][1] - spans[i].from })) : e.evenly(lines[i].text, clip.sound.length / clip.hz) };
    });
  })();
  made.set(body, making);
  making.catch(() => made.delete(body));
  return making;
}

type Made = { project: e.Project; media: Media[] };
const recording = (data: Float32Array, hz: number, said: string) => soundMedia(data, hz, `AI voice: ${said.slice(0, 40)}`, wavOf(data, hz));

const movedBy = (words: Word[], when: (t: number) => number): Word[] => words.map((w) => { const start = when(Math.max(0, w.start)); return { text: w.text, start: e.round(start), end: e.round(Math.max(start + 0.05, when(w.end))) }; });
const saidBy = (sounds: e.Sound[]) => sounds.flatMap((s) => e.wordsIn(s).map((w) => ({ text: w.text, start: s.start + w.start, end: s.start + w.end })));

/** Replaces the speaker, sentence by sentence, at the moments they spoke. */
export async function revoice(p: e.Project, ears: Ears, voice: Voice, signal: AbortSignal): Promise<Made> {
  const off = new Set(p.clips.filter((c) => c.volume === 0).map((c) => c.id));
  const groups = sentences(e.heardOn(p, heardOf(ears)).filter((w) => !off.has(w.clip))), said = groups.flat();
  if (!said.length) throw new Error(nobody);
  const lines = await rewrite(groups, spokenIn(p, ears), voice.language, voice.speaker, signal);
  const clips = (await Promise.all(batches(lines).map((g) => voiced(g, voice, signal)))).flat();
  const { sounds, placed, when } = fit(said, clips, Math.max(e.mainLength(p), said.at(-1)!.to));
  const media = sounds.map((s, i) => recording(s, clips[i].hz, lines[i].text));
  const next: e.Sound[] = media.map((m, i) => ({
    id: e.newId("s"), media: m.id, role: "voice", start: e.round(placed[i].from), from: 0, to: m.seconds, speed: e.round(placed[i].speed), volume: 1, ai: true, said: lines[i].text, words: movedBy(clips[i].words, when[i]),
    before: Math.max(0, placed[i].from - said[i].from) + 0.15, after: Math.max(0, said[i].to - placed[i].to) + 0.2,
  }));
  let project: e.Project = { ...p, sounds: [...p.sounds.filter((s) => !(s.ai && s.before)), ...next] };
  // Captions in the old words would no longer match what is said.
  if (p.texts.some((t) => t.role === "caption")) project = e.setCaptions(project, e.captionsFrom(saidBy(next), voice.language, roomFor(p)));
  return { project, media };
}

/** Nine moments of the edited video on one sheet, small and numbered. */
async function sheetOf(p: e.Project, library: Library): Promise<string> {
  const stage = new Stage(library), [w, h] = e.sizes[p.shape], high = 240, wide = Math.round((w / h) * high), one = document.createElement("canvas"), all = document.createElement("canvas"), many = 9;
  one.width = wide; one.height = high; all.width = wide * 3; all.height = high * 3;
  const pen = all.getContext("2d")!, bare = { ...p, texts: [], sounds: [] }, long = e.mainLength(p);
  try {
    for (let i = 0; i < many; i++) {
      await stage.draw(one, bare, ((i + 0.5) / many) * long);
      const x = (i % 3) * wide, y = Math.floor(i / 3) * high;
      pen.drawImage(one, x, y);
      pen.fillStyle = "#000"; pen.fillRect(x, y, 30, 28); pen.fillStyle = "#fff"; pen.font = "bold 22px sans-serif"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillText(String(i + 1), x + 15, y + 15);
    }
  } finally { stage.close(); }
  return all.toDataURL("image/jpeg", 0.75);
}

/** A script from a few words about the video. The picture is only sent when `look` is on. */
export async function write(p: e.Project, library: Library, idea: string, language: Language, look: boolean, signal: AbortSignal): Promise<string> {
  const sheet = look ? await sheetOf(p, library) : undefined;
  return (await send<{ lines: string[] }>("/api/revoice/script", json({ idea, language, seconds: Math.min(600, Math.max(1, e.mainLength(p))), sheet }, signal))).lines.join("\n");
}

/** Shares a script over the video as captions, and has a voice read it when one is given. */
export async function useScript(p: e.Project, script: string, language: Language, voice: Voice | null, signal: AbortSignal): Promise<Made> {
  const long = e.mainLength(p), said = spread(script, long), now = e.scriptOf(script, language);
  if (!said.length) throw new Error("There are no words in this script yet.");
  const clean = { ...p, sounds: p.sounds.filter((s) => !(s.ai && s.before)) };
  const lines = voice || now !== language ? await rewrite([said], now, language, voice?.speaker ?? "man", signal) : said.map((s): Spoken => ({ text: s.text, emotion: "warm" }));
  if (!voice) return { media: [], project: e.setCaptions(clean, e.captionsFrom(lines.flatMap((l, i) => timed(l.text, said[i].from, said[i].to)), language, roomFor(p))) };
  const clips = (await Promise.all(batches(lines).map((g) => voiced(g, { ...voice, language }, signal)))).flat();
  // Each line starts as soon as its share of the video does, and none is stretched to fill it.
  const { sounds, placed, when } = fit(said.map((s, i) => ({ from: s.from, to: Math.max(s.to, s.from + clips[i].sound.length / clips[i].hz) })), clips, long);
  const media = sounds.map((s, i) => recording(s, clips[i].hz, lines[i].text));
  const next = media.map((m, i): e.Sound => ({
    id: e.newId("s"), media: m.id, role: "voice", start: e.round(placed[i].from), from: 0, to: m.seconds, speed: e.round(placed[i].speed), volume: 1, ai: true, said: lines[i].text, words: movedBy(clips[i].words, when[i]),
    // The video's own sound stays off between the lines too, so it doesn't come and go.
    before: placed[i].from - (placed[i - 1]?.to ?? 0) + 0.01, after: i === media.length - 1 ? Math.max(0, long - placed[i].to) : 0,
  }));
  return { media, project: e.setCaptions({ ...clean, sounds: [...clean.sounds, ...next] }, e.captionsFrom(saidBy(next), language, roomFor(p))) };
}

/** Says something new at one moment. */
export async function narrate(p: e.Project, text: string, at: number, voice: Voice, emotion: Spoken["emotion"], signal: AbortSignal): Promise<Made> {
  const [clip] = await voiced([{ text: text.slice(0, 300), emotion }], voice, signal);
  const { sounds, when } = fit([{ from: 0, to: 999 }], [clip], 999), media = recording(sounds[0], clip.hz, text);
  return { media: [media], project: { ...p, sounds: [...p.sounds, { id: e.newId("s"), media: media.id, role: "voice", start: e.round(at), from: 0, to: media.seconds, speed: 1, volume: 1, ai: true, said: text, words: movedBy(clip.words, when[0]), before: 0, after: 0 }] } };
}

/** Takes out the long silences. */
export function tighten(p: e.Project, ears: Ears): e.Project {
  const heard = heardOf(ears);
  if (!e.speech(p, heard).length) throw new Error(nobody);
  return e.tighten(p, heard);
}
