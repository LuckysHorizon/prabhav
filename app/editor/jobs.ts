import * as e from "../../lib/editor.ts";
import { batches, fit, toLines, type Heard, type Said, type Spoken, type Word } from "../../lib/revoice.ts";
import type { Language } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { clipsOf, type Clip } from "../revoice/video.ts";
import { wavOf } from "../studio/record.ts";
import type { Library } from "./engine.ts";
import { peakStep, soundMedia, type Media } from "./media.ts";

/** Work that needs Sarvam. Only sound and words are sent, never the picture. */
export type Ears = { parts: Record<string, Word[]>; spoken: Record<string, string> };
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
  let next = ears;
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
          const reply = await send<{ words: Word[]; language: Heard | null }>("/api/revoice/hear", { body, headers: { "Content-Type": "audio/wav" }, signal });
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
const nobody = "Nobody speaks in this video, so there are no words to use.";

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
const roomFor = (p: e.Project) => (p.shape === "wide" ? 34 : 22);
const timed = (text: string, from: number, to: number) => e.evenly(text, to - from).map((w) => ({ text: w.text, start: w.start + from, end: w.end + from }));

export async function caption(p: e.Project, ears: Ears, language: Language | undefined, signal: AbortSignal): Promise<e.Project> {
  let words = e.speech(p, heardOf(ears));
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

const made = new Map<string, Promise<Clip[]>>();
/** Voices made on this page, so the same words are never paid for twice. */
function voiced(lines: Spoken[], { language, speaker, voice }: Voice, signal: AbortSignal): Promise<Clip[]> {
  const body = JSON.stringify({ lines, language, speaker, voice: voice ?? voices[language][speaker][0].id }), known = made.get(body);
  if (known) return known;
  const making = (async () => {
    const response = await fetch("/api/revoice/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body, signal });
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "The voice couldn't be made. Try again.");
    const spans = (response.headers.get("X-Lines") ?? "").split(",").map((s) => { const [from, to] = s.split("-").map(Number); return { from, to }; });
    return clipsOf(await response.blob(), spans);
  })();
  made.set(body, making);
  making.catch(() => made.delete(body));
  return making;
}

type Made = { project: e.Project; media: Media[] };
const recording = (data: Float32Array, hz: number, said: string) => soundMedia(data, hz, `AI voice: ${said.slice(0, 40)}`, wavOf(data, hz));

/** Replaces the speaker, sentence by sentence, at the moments they spoke. */
export async function revoice(p: e.Project, ears: Ears, voice: Voice, signal: AbortSignal): Promise<Made> {
  const off = new Set(p.clips.filter((c) => c.volume === 0).map((c) => c.id));
  const groups = sentences(e.heardOn(p, heardOf(ears)).filter((w) => !off.has(w.clip))), said = groups.flat();
  if (!said.length) throw new Error(nobody);
  const lines = await rewrite(groups, spokenIn(p, ears), voice.language, voice.speaker, signal);
  const clips = (await Promise.all(batches(lines).map((g) => voiced(g, voice, signal)))).flat();
  const { sounds, placed } = fit(said, clips, Math.max(e.mainLength(p), said.at(-1)!.to));
  const media = sounds.map((s, i) => recording(s, clips[i].hz, lines[i].text));
  const next: e.Sound[] = media.map((m, i) => ({
    id: e.newId("s"), media: m.id, role: "voice", start: e.round(placed[i].from), from: 0, to: m.seconds, speed: e.round(placed[i].speed), volume: 1, ai: true, said: lines[i].text,
    before: Math.max(0, placed[i].from - said[i].from) + 0.15, after: Math.max(0, said[i].to - placed[i].to) + 0.2,
  }));
  let project: e.Project = { ...p, sounds: [...p.sounds.filter((s) => !(s.ai && s.before)), ...next] };
  // Captions in the old words would no longer match what is said.
  if (p.texts.some((t) => t.role === "caption")) project = e.setCaptions(project, e.captionsFrom(lines.flatMap((l, i) => timed(l.text, placed[i].from, placed[i].to)), voice.language, roomFor(p)));
  return { project, media };
}

/** Says something new at one moment. */
export async function narrate(p: e.Project, text: string, at: number, voice: Voice, emotion: Spoken["emotion"], signal: AbortSignal): Promise<Made> {
  const [clip] = await voiced([{ text: text.slice(0, 300), emotion }], voice, signal);
  const media = recording(fit([{ from: 0, to: 999 }], [clip], 999).sounds[0], clip.hz, text);
  return { media: [media], project: { ...p, sounds: [...p.sounds, { id: e.newId("s"), media: media.id, role: "voice", start: e.round(at), from: 0, to: media.seconds, speed: 1, volume: 1, ai: true, said: text, before: 0, after: 0 }] } };
}

/** Takes out the long silences. */
export function tighten(p: e.Project, ears: Ears): e.Project {
  const heard = heardOf(ears);
  if (!e.speech(p, heard).length) throw new Error(nobody);
  return e.tighten(p, heard);
}
