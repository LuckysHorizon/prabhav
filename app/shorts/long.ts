import type { InputAudioTrack, InputVideoTrack } from "mediabunny";
import * as e from "../../lib/editor.ts";
import type { Line } from "../../lib/moments.ts";
import type { Word } from "../../lib/revoice.ts";
import { type CaptionOnly, type Drawn, type Language } from "../../lib/types.ts";
import { caption, revoice, send, speakerOf, type Ears } from "../editor/jobs.ts";
import { peaksOf, rate, type Media } from "../editor/media.ts";
import { saveFile, saveWork } from "../editor/store.ts";
import { loadPerson, whereIs } from "../looks/person.ts";
import { wavOf } from "../studio/record.ts";

/** A long video, opened without loading it: its sound and pictures are read only where they are needed. */
export type Long = { file: File; key: string; seconds: number; first: number; width: number; height: number; track: InputVideoTrack; sound: InputAudioTrack; url: string; close: () => void };
/** One heard stretch. `to` is where the next one begins. */
type Part = { from: number; to: number; lines: Line[]; words: Word[]; language: string | null };
export type Heard = { lines: Line[]; words: Word[]; language: string | null };
/** How the wide picture sits in a tall frame: the whole of it, or the part around `centre`, from 0 to 1. */
export type Frame = { whole: boolean; centre: number };
export type Wish = { voice: Language | "original"; captions: Language | CaptionOnly | ""; letters: e.Lettering };

const hz = 16000, step = 0.05;

export async function openLong(file: File): Promise<Long> {
  const cannot = new Error(`This browser can't open ${file.name}. Save it as an MP4 (H.264) and add it again.`);
  const m = await import("mediabunny");
  const input = new m.Input({ formats: m.ALL_FORMATS, source: new m.BlobSource(file) });
  try {
    if (!await input.canRead()) throw cannot;
    const track = await input.getPrimaryVideoTrack(), sound = await input.getPrimaryAudioTrack();
    if (!track || !await track.canDecode()) throw cannot;
    if (!sound || !await sound.canDecode()) throw new Error(`${file.name} has no sound we can read. Moments are found from what is said.`);
    const first = Math.max(0, await track.getFirstTimestamp()), seconds = await track.computeDuration() - first;
    if (seconds < 30) throw new Error(`${file.name} is already short. Open it in the editor instead.`);
    return { file, key: `${file.name}:${file.size}:${file.lastModified}`, seconds, first, width: await track.getDisplayWidth(), height: await track.getDisplayHeight(), track, sound, url: URL.createObjectURL(file), close: () => input.dispose() };
  } catch (error) {
    input.dispose();
    throw error instanceof Error && error.message.startsWith(file.name) ? error : cannot;
  }
}

/** The sound between two times. Only this stretch is ever in memory. */
async function soundOf(long: Long, from: number, to: number, into: number, channels: number) {
  const m = await import("mediabunny"), begin = long.first + from;
  const mix = new OfflineAudioContext(channels, Math.max(1, Math.ceil((to - from) * into)), into);
  for await (const part of new m.AudioBufferSink(long.sound).buffers(begin, long.first + to)) {
    const at = part.timestamp - begin;
    if (at + part.buffer.duration <= 0) continue;
    const source = mix.createBufferSource();
    source.buffer = part.buffer;
    source.connect(mix.destination);
    source.start(Math.max(0, at), Math.max(0, -at));
  }
  return mix.startRendering();
}

// What was heard is kept for this visit, so trying again never pays twice.
const kept = new Map<string, Part[]>();
const shelf = (key: string) => `prabhav-heard:${key}`;
function remembered(key: string): Part[] {
  if (!kept.has(key)) {
    let parts: Part[] = [];
    try { parts = JSON.parse(sessionStorage.getItem(shelf(key)) ?? "[]"); } catch { /* Starting again is fine. */ }
    kept.set(key, parts);
  }
  return kept.get(key)!;
}
function remember(key: string, part: Part) {
  const parts = remembered(key);
  parts.push(part);
  try { sessionStorage.setItem(shelf(key), JSON.stringify(parts)); } catch { /* Memory still has it. */ }
}
/** Seconds of this stretch that still have to be heard, so the price can be shown first. */
export function unheard(long: Long, from: number, to: number): number {
  let at = from, left = 0;
  while (at < to - 0.3) {
    const known = remembered(long.key).find((p) => Math.abs(p.from - at) < 0.01 && p.to <= to + 0.01);
    if (!known) left += Math.min(80, to - at);
    at = known ? known.to : at + 80;
  }
  return Math.min(left, to - from);
}

/** Listens to a stretch in parts of about 80 seconds, split where it is quiet, three at a time. */
export async function listen(long: Long, from: number, to: number, onPart: (seconds: number) => void, signal: AbortSignal): Promise<Heard> {
  const parts: Part[] = [], open = new Set<Promise<void>>();
  let at = from, failed: unknown;
  while (at < to - 0.3 && !failed) {
    signal.throwIfAborted();
    const known = remembered(long.key).find((p) => Math.abs(p.from - at) < 0.01 && p.to <= to + 0.01);
    if (known) { parts.push(known); onPart(known.to - known.from); at = known.to; continue; }
    const end = Math.min(to, at + 88), data = (await soundOf(long, at, end, hz, 1)).getChannelData(0);
    let cut = end;
    if (end < to) {
      let least = Infinity;
      for (let t = 66; t < 86; t += step) {
        let most = 0;
        for (let i = Math.floor(t * hz); i < (t + step) * hz; i += 4) most = Math.max(most, Math.abs(data[i]));
        if (most < least) { least = most; cut = at + t + step / 2; }
      }
    }
    const start = at, said = data.slice(0, Math.floor((cut - start) * hz));
    const work = (async () => {
      let part: Part = { from: start, to: cut, lines: [], words: [], language: null };
      if (said.length > hz * 0.4 && said.some((v) => Math.abs(v) > 0.01)) {
        try {
          const reply = await send<Heard>("/api/revoice/hear", { body: wavOf(said, hz), headers: { "Content-Type": "audio/wav" }, signal });
          part = { ...part, language: reply.language, lines: reply.lines.map((l) => ({ text: l.text, from: l.from + start, to: l.to + start })), words: reply.words.map((w) => ({ text: w.text, start: w.start + start, end: w.end + start })) };
        } catch (error) {
          // Music and applause have no words, and that is a fine answer.
          if ((error as { status?: number }).status !== 422) throw error;
        }
      }
      remember(long.key, part);
      parts.push(part);
      onPart(cut - start);
    })().catch((error) => { failed ??= error; });
    open.add(work);
    work.finally(() => open.delete(work));
    if (open.size >= 3) await Promise.race(open);
    at = cut;
  }
  // The rest are let finish, since they are paid for.
  await Promise.all(open);
  if (failed) throw failed;
  parts.sort((a, b) => a.from - b.from);
  const lines = parts.flatMap((p) => p.lines);
  if (!lines.length) throw new Error("Nobody speaks in this part. Choose another part of the video.");
  const count = new Map<string, number>();
  for (const p of parts) if (p.language) count.set(p.language, (count.get(p.language) ?? 0) + p.words.length);
  return { lines, words: parts.flatMap((p) => p.words), language: [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null };
}

/** A little air on both sides, without touching the sentences next to it. */
export function spanOf(lines: Line[], m: { first: number; last: number }, seconds: number) {
  const before = lines[m.first - 1]?.to ?? 0, after = lines[m.last + 1]?.from ?? seconds;
  return { from: Math.max(0, Math.min(lines[m.first].from, Math.max(before, lines[m.first].from - 0.2))), to: Math.min(seconds, Math.max(lines[m.last].to, Math.min(after, lines[m.last].to + 0.4))) };
}

/** Looks at a few frames for the person speaking. With nobody, or people too far apart for a tall frame, the whole picture is shown. */
export async function lookAt(long: Long, from: number, to: number): Promise<{ frame: Frame; still: string }> {
  const m = await import("mediabunny"), wide = long.width / long.height, tall = 9 / 16;
  const high = 480, sink = new m.CanvasSink(long.track, { width: Math.max(2, Math.round((high * wide) / 2) * 2), height: high, fit: "fill" });
  const times = [0.06, 0.28, 0.5, 0.72, 0.94].map((part) => long.first + from + (to - from) * part), centres: number[] = [];
  let still = "", seen = 0;
  await loadPerson();
  for await (const f of sink.canvasesAtTimestamps(times)) {
    if (!f) continue;
    const c = document.createElement("canvas");
    c.width = f.canvas.width; c.height = f.canvas.height;
    c.getContext("2d")!.drawImage(f.canvas, 0, 0);
    if (!still) still = c.toDataURL("image/jpeg", 0.8);
    seen++;
    if (wide <= tall * 1.1) continue;
    const spot = await whereIs(c, tall / wide);
    if (spot && spot.share > 0.55) centres.push(spot.centre);
  }
  if (wide <= tall * 1.1) return { still, frame: { whole: false, centre: 0.5 } };
  centres.sort((a, b) => a - b);
  const middle = centres[Math.floor(centres.length / 2)] ?? 0.5, near = centres.filter((c) => Math.abs(c - middle) < (tall / wide) * 0.6).length;
  return { still, frame: { whole: near < Math.max(2, seen * 0.6), centre: Math.round(middle * 100) / 100 } };
}

/** Where a tall window sits on the wide picture, from 0 at the left to 1 at the right. The page and the finished video share it. */
export function slide(long: { width: number; height: number }, centre: number) {
  const shown = Math.min(1, (long.height * 9) / 16 / long.width);
  return shown >= 1 ? 0.5 : Math.min(1, Math.max(0, (centre - shown / 2) / (1 - shown)));
}

export type Made = { project: e.Project; library: Map<string, Media>; ears: Ears };
/** One moment as an editor project: cut, framed, titled, captioned and, if asked, spoken in another language. */
export async function buildShort(long: Long, heard: Heard, span: { from: number; to: number }, title: string, frame: Frame, wish: Wish, signal: AbortSignal): Promise<Made> {
  const seconds = span.to - span.from, buffer = await soundOf(long, span.from, span.to, rate, 2);
  const media: Media = { id: e.newId("m"), name: title || long.file.name, kind: "video", file: long.file, seconds, width: long.width, height: long.height, still: "", thumbs: [], peaks: peaksOf(buffer), buffer, track: long.track, first: long.first + span.from, close: () => {} };
  const words = heard.words.filter((w) => w.start >= span.from - 0.05 && w.end <= span.to + 0.05).map((w) => ({ text: w.text, start: Math.max(0, w.start - span.from), end: Math.min(seconds, w.end - span.from) }));
  const library = new Map([[media.id, media]]), ears: Ears = { parts: { [`${media.id}#0`]: words }, spoken: heard.language ? { [media.id]: heard.language } : {} };
  const [w, h] = e.sizes.tall, wide = long.width * Math.max(w / long.width, h / long.height);
  const clip = { ...e.newClip(media.id, seconds, false), whole: frame.whole, place: { ...e.still, x: frame.whole ? 0 : e.round((0.5 - slide(long, frame.centre)) * ((wide - w) / w)) } };
  let project: e.Project = { ...e.empty(), name: title || "Short", letters: wish.letters, clips: [clip] };
  if (wish.voice !== "original") {
    const spoken = await revoice(project, ears, { language: wish.voice, speaker: speakerOf(project, library, ears) }, signal);
    for (const m of spoken.media) library.set(m.id, m);
    project = spoken.project;
  }
  project = await caption(project, ears, wish.captions || undefined, signal);
  if (title) project = { ...project, texts: [...project.texts, { id: e.newId("t"), role: "title", text: title, language: e.drawnOf(title, (heard.language ?? "en-IN") as Drawn), start: 0, length: Math.min(3, seconds), words: [], place: e.still, keys: [] }] };
  return { project, library, ears };
}

/** Cuts the moment out as its own small file, so the editor can open it later without the long video. */
export async function sendToEditor(long: Long, span: { from: number; to: number }, made: Made, signal: AbortSignal) {
  const m = await import("mediabunny"), id = made.project.clips[0].media;
  const input = new m.Input({ formats: m.ALL_FORMATS, source: new m.BlobSource(long.file) });
  try {
    const output = new m.Output({ format: new m.Mp4OutputFormat({ fastStart: "in-memory" }), target: new m.BufferTarget() });
    const work = await m.Conversion.init({ input, output, tracks: "primary", trim: { start: long.first + span.from, end: long.first + span.to } });
    if (!work.isValid) throw new Error("This browser can't cut this kind of video. Download the Short instead.");
    const stop = () => { work.cancel().catch(() => {}); };
    signal.addEventListener("abort", stop, { once: true });
    try { await work.execute(); } finally { signal.removeEventListener("abort", stop); }
    signal.throwIfAborted();
    const file = new Blob([output.target.buffer!], { type: "video/mp4" });
    for (const [key, item] of made.library) await saveFile(key === id ? { ...item, file } : item);
    await saveWork({ project: made.project, heard: made.ears.parts, spoken: made.ears.spoken, media: [...made.library.values()].map(({ id, name }) => ({ id, name })) });
  } finally { input.dispose(); }
}
