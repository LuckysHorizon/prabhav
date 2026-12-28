import { arrange, mostStills, roomAt, slotsFor, type Described } from "../../lib/describe.ts";
import { batches, type Said, type Word } from "../../lib/revoice.ts";
import type { Language } from "../../lib/types.ts";
import { json, send } from "../editor/jobs.ts";
import { voiced } from "../revoice/recast.tsx";
import { soundOf, type Clip, type Source } from "../revoice/video.ts";
import { shoot } from "../studio/film.ts";
import { described, sheetsOf, tidied } from "./film.ts";

/** The steps of describing a video, shared by the page with all the controls and by Saathi, the voice guide. */
export type Heard = { words: Word[]; lines: Said[] };
export type Cue = { id: number; at: number; text: string; english: string; sure: boolean };
export type Cast = { narration?: import("../../lib/revoice.ts").Narration; language: Language; speaker: "man" | "woman"; voice: string };
let count = 0;
export const newId = () => ++count;

/** Every word said in the video. Music and street sounds have none, and that is a fine answer. */
export async function hearVideo(source: Source, signal: AbortSignal): Promise<Heard> {
  const wav = await soundOf(source);
  if (!wav) return { words: [], lines: [] };
  try { return await send<Heard>("/api/revoice/hear", { body: wav, headers: { "Content-Type": "audio/wav" }, signal }); }
  catch (error) {
    if ((error as { status?: number }).status !== 422) throw error;
    return { words: [], lines: [] };
  }
}

/** Writes what the picture shows. Null when nobody stops talking and the picture may not wait. */
export async function writeCues(source: Source, said: Heard, { language, about, waits }: { language: Language; about: string; waits: boolean }, signal: AbortSignal): Promise<{ summary: string; cues: Cue[] } | null> {
  const slots = slotsFor(said.words, said.lines, source.seconds, waits);
  if (!slots.length) return null;
  const { sheets, times } = await sheetsOf(source, mostStills);
  const reply = await send<{ summary: string; lines: Described[] }>("/api/describe", json({ language, seconds: source.seconds, sheets, times, slots, lines: said.lines.map(({ text, from, to }) => ({ text, from, to })), about }, signal));
  return { summary: reply.summary, cues: reply.lines.map((l) => ({ id: newId(), at: slots[l.slot].at, text: l.text, english: l.english, sure: l.sure })) };
}

/** One recording for each cue, in their order. Lines are recorded in groups, and only a group that changed is paid for again. */
export const recordCues = async (cues: Cue[], { language, speaker, voice, narration }: Cast): Promise<Clip[]> =>
  tidied((await Promise.all(batches(cues.map((c) => ({ text: c.text.trim(), emotion: "warm" as const }))).map((group) => voiced(group, language, speaker, voice, narration)))).flat());

/** Puts the recordings into the video. `cues` must be in the order of their times. */
export async function makeVideo(source: Source, said: Heard, cues: Cue[], clips: Clip[], waits: boolean, screen: HTMLCanvasElement, onPart: (part: number) => void, signal: AbortSignal) {
  const { film, plan } = await previewMix(source, said, cues, clips, waits);
  screen.width = film.width; screen.height = film.height;
  return { ...await shoot(film, screen, onPart, signal), plan };
}

export async function previewMix(source: Source, said: Heard, cues: Cue[], clips: Clip[], waits: boolean) {
  const plan = arrange(cues.map((c, i) => ({ at: c.at, room: roomAt(said.words, c.at, source.seconds), long: clips[i].sound.length / clips[i].hz })), source.seconds, waits);
  const film = await described(source, clips, plan);

  return { film, plan };
}
