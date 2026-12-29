import { applySteps, describe, name as nameOf, type Answer, type Step } from "../../lib/agent.ts";
import * as e from "../../lib/editor.ts";
import { fewestWords, fromShots, setHook, tidyUp, timeline, wordsOf } from "../../lib/first.ts";
import { fromClips } from "../../lib/ideas.ts";
import type { Post } from "../../lib/post.ts";
import type { Heard, Word } from "../../lib/revoice.ts";
import type { Script } from "../../lib/short.ts";
import { cut, templates, type TemplateId } from "../../lib/templates.ts";
import { languages, type Language } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { caption, direct, hear, heardOf, json, narrate, revoice, send, speakerOf, spokenIn, tighten, type Ears, type Voice } from "../editor/jobs.ts";
import { Stage, type Library } from "../editor/engine.ts";
import { openMedia, soundMedia, type Media } from "../editor/media.ts";
import { contactSheets, readClip } from "../shorts/clips.ts";
import { lookAt, slide } from "../shorts/long.ts";
import { getSound } from "../studio/sound.ts";

/** Everything the page holds about one video. A change makes a new one, so undo is only going back. */
export type Work = {
  project: e.Project; ears: Ears; spoken: Heard;
  /** Talking keeps the person's own voice. Written is for clips where nobody talks. */
  way: "talking" | "written";
  /** The clips before the quiet was taken out, and as they were right after. */
  full?: e.Clip[]; cut?: string;
  /** Which text is the words at the start, and what was written for each language. */
  hook?: string; posts: Partial<Record<Heard, Post>>; told: string;
  /** Wide clips that were framed to fill a phone. */
  framed: string[];
  written?: { language: Language; speaker: "man" | "woman" };
  /** The language of the last AI voice made, so it can be switched on again. */
  voice?: { language: Language; speaker: "man" | "woman" };
};
export type Stepping = (label: string) => void;

export const stamp = (clips: e.Clip[]) => JSON.stringify(clips.map((c) => [c.media, c.from, c.to]));
export const spokenNow = (w: Work): Heard => w.way === "written" ? w.written!.language : (w.project.tongue && w.project.tongue !== "own" ? w.project.tongue : w.spoken);
export const drawn = (code: Heard) => (code in languages ? code : "hi-IN") as Language;

export async function openAll(files: File[], library: Library, onOne: (n: number) => void, signal: AbortSignal): Promise<{ list: Media[]; wrong: string[] }> {
  const list: Media[] = [], wrong: string[] = [];
  // One at a time: opening many phone videos together can use up a phone's memory.
  for (const [n, file] of files.entries()) {
    signal.throwIfAborted();
    onOne(n);
    try { const m = await openMedia(file, file.name); if (m.kind === "sound") { m.close(); wrong.push(`${file.name} is only sound. Add it later, under Music.`); } else { library.set(m.id, m); list.push(m); } }
    catch (error) { wrong.push(error instanceof Error ? error.message : `${file.name} couldn't be opened.`); }
  }
  return { list, wrong };
}

export function projectOf(list: Media[]): e.Project {
  return { ...e.empty(), name: list[0].name.replace(/\.\w+$/, ""), clips: list.map((m) => e.newClip(m.id, m.seconds, m.kind === "image")) };
}

export async function listen(p: e.Project, library: Library, ears: Ears, signal: AbortSignal) {
  const next = await hear(p, library, ears, signal), words = e.readable(e.speech(p, heardOf(next)));
  return { ears: next, talking: words.length >= fewestWords };
}

/** Wide clips fill a phone's screen, with whoever is talking kept in the middle. Without anyone to follow, the whole picture is shown. */
async function frame(p: e.Project, library: Library): Promise<{ project: e.Project; framed: string[] }> {
  const framed: string[] = [], [w, h] = e.sizes.tall, clips: e.Clip[] = [];
  for (const c of p.clips) {
    const m = library.get(c.media);
    if (!m?.track || m.width <= m.height) { clips.push(c); continue; }
    try {
      const { frame } = await lookAt({ width: m.width, height: m.height, track: m.track, first: m.first }, c.from, c.to), wide = m.width * Math.max(w / m.width, h / m.height);
      clips.push({ ...c, whole: frame.whole, place: { ...c.place, x: frame.whole ? 0 : e.round((0.5 - slide(m, frame.centre)) * ((wide - w) / w)) } });
      if (!frame.whole) framed.push(m.id);
    } catch (error) { console.warn("The person couldn't be found, so the whole picture is shown", error); clips.push({ ...c, whole: true }); }
  }
  return { project: { ...p, clips }, framed };
}

export const askPost = (words: string, told: string, language: Heard, signal: AbortSignal) => send<Post>("/api/post", json({ words, told, language }, signal));

/** Someone is talking: their voice stays, the quiet goes, and the words are written on. */
export async function firstTalking(start: e.Project, library: Library, ears: Ears, step: Stepping, signal: AbortSignal): Promise<Work> {
  const heard = heardOf(ears), spoken = spokenIn(start, ears) ?? "en-IN", stills = new Set([...library.values()].filter((m) => m.kind === "image").map((m) => m.id));
  step("Cutting the quiet parts");
  const put = await frame(start, library);
  signal.throwIfAborted();
  const full = put.project.clips;
  let project = tidyUp(put.project, heard, stills);
  const after = stamp(project.clips);
  step("Writing captions and a title");
  const [captioned, post] = await Promise.all([
    caption(project, ears, undefined, signal),
    // The video is worth having without its titles, and they can be asked for again.
    askPost(wordsOf(project, heard), "", spoken, signal).catch((error) => { if (signal.aborted) throw error; console.warn("No titles yet", error); return undefined; }),
  ]);
  const titled = post?.hook ? setHook(captioned, post.hook, drawn(spoken)) : { project: captioned, id: undefined };
  project = titled.project;
  return { project, ears, spoken, way: "talking", full: stamp(full) === after ? undefined : full, cut: after, hook: titled.id, posts: post ? { [spoken]: post } : {}, told: "", framed: put.framed };
}

/** Nobody is talking: the shots are chosen, the words written and performed, and all of it put on a timeline that can still be changed. */
export async function firstWritten(list: Media[], library: Library, wish: { idea: string; language: Language; speaker: "man" | "woman" }, step: Stepping, signal: AbortSignal): Promise<Work> {
  step("Looking through your clips");
  const used = list.slice(0, 12), clips: Awaited<ReturnType<typeof readClip>>[] = [];
  try {
    for (const m of used) { signal.throwIfAborted(); clips.push(await readClip(m.file instanceof File ? m.file : new File([m.file], m.name, { type: m.file.type }))); }
    const { sheets, frames } = contactSheets(clips, 48), template: TemplateId = "story", slots = templates[template].slots;
    step("Choosing shots and writing the words");
    const idea = wish.idea.trim().length >= 8 ? wish.idea.trim() : wish.idea.trim() ? `It's about ${wish.idea.trim()}. ${fromClips}` : fromClips;
    const script = await send<Script>("/api/short", json({ idea, language: wish.language, speaker: wish.speaker, place: "everyday", template: { id: template }, sheets, frames }, signal));
    step("Recording the voice");
    const voice = voices[wish.language][wish.speaker][0].id, sound = await getSound(script.take, { key: voice });
    signal.throwIfAborted();
    step("Putting it together");
    const buffer = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await sound.blob.arrayBuffer()), data = buffer.getChannelData(0), pace = 1 / 30, size = Math.round(buffer.sampleRate * pace);
    const loud = Array.from({ length: Math.ceil(data.length / size) }, (_, i) => { let sum = 0; const to = Math.min(data.length, (i + 1) * size); for (let k = i * size; k < to; k++) sum += data[k] ** 2; return Math.sqrt(sum / size) > 0.006 ? 1 : 0; });
    const recording = soundMedia(data, buffer.sampleRate, "AI voice", sound.blob);
    library.set(recording.id, recording);
    const lines = script.take.beats.map((b, i) => {
      const start = i ? sound.times[i] : 0, end = sound.times[i + 1] ?? buffer.duration;
      return { text: b.text, emotion: b.emotion, screen: script.parts[i]?.screen ?? "", start, end, words: timeline(b.text, start, end, loud, pace) };
    });
    const seconds = Math.ceil((buffer.duration + 0.9) * 30) / 30;
    const shots = cut(slots, sound.times, seconds, script.parts.map((p) => p.frames.map((n) => frames[n - 1])), clips.map((c) => c.footage));
    let project: e.Project = { ...fromShots(shots, used.map((m) => ({ id: m.id, image: m.kind === "image" })), { id: recording.id, seconds: buffer.duration }, lines, { language: wish.language, speaker: wish.speaker, voice }), name: list[0].name.replace(/\.\w+$/, "") };
    const none: Ears = { parts: {}, spoken: {} };
    step("Writing captions and titles");
    const [captioned, post] = await Promise.all([
      caption(project, none, undefined, signal),
      askPost(script.take.beats.map((b) => b.text).join(" "), wish.idea.trim(), wish.language, signal).catch((error) => { if (signal.aborted) throw error; console.warn("No titles yet", error); return undefined; }),
    ]);
    project = captioned;
    return { project, ears: none, spoken: wish.language, way: "written", posts: post ? { [wish.language]: post } : {}, told: wish.idea.trim(), framed: [], written: { language: wish.language, speaker: wish.speaker } };
  } finally { for (const c of clips) c.close(); }
}

/** The same video in another voice. The words at the start and the post follow it into the new language. */
export async function newVoice(w: Work, library: Library, voice: Voice, step: Stepping, signal: AbortSignal): Promise<Work> {
  step(`Recording it in ${languages[voice.language].name}`);
  const bare = e.stands, base = w.project.sounds.some(bare) ? e.showVersion(w.project, "own") : w.project;
  const made = await revoice(base, w.ears, voice, signal);
  for (const m of made.media) library.set(m.id, m);
  const next: Work = { ...w, project: made.project, voice: { language: voice.language, speaker: voice.speaker } };
  const post = w.posts[voice.language] ?? await askPost(wordsOf(made.project, heardOf(w.ears)), w.told, voice.language, signal).catch((error) => { if (signal.aborted) throw error; return undefined; });
  return post ? withHook({ ...next, posts: { ...w.posts, [voice.language]: post } }) : next;
}

/** Puts the words written for the language now being spoken at the start, unless someone wrote their own or took them off. */
export function withHook(w: Work): Work {
  const now = spokenNow(w), text = w.posts[now]?.hook, old = w.project.texts.find((t) => t.id === w.hook);
  if (!text || !old || !Object.values(w.posts).some((p) => p?.hook === old.text)) return w;
  return { ...w, project: setHook(w.project, text, drawn(now), w.hook).project };
}

/** Works out a request in plain words and does all of it. Each step is told as it starts. */
export async function carryOut(wish: string, before: { ask: string; say: string }[], w: Work, library: Library, step: Stepping, signal: AbortSignal): Promise<{ work: Work; say: string; did: string[] }> {
  let { ears, project } = w;
  const start = project, names = Object.fromEntries([...library.values()].map((m) => [m.id, m.name]));
  const plan = (listened: boolean) => { const heard = heardOf(ears); return send<Answer>("/api/edit", json({ ask: wish, before, listened, project: describe(start, names, heard, e.speech(start, heard), 0) }, signal)); };
  step("Working out what to change");
  // Its words are already known, or nobody talks in it. Either way there's nothing more to listen for.
  const reply = await plan(true), steps = reply.steps.filter((s) => s.do !== "listen");
  const slow: Step["do"][] = ["pauses", "voice", "direct", "captions"], quick = steps.filter((s) => s.do !== "narrate" && !slow.includes(s.do));
  const script = drawn(spokenNow(w)), did = steps.map(nameOf);
  const keep = (made: { project: e.Project; media: Media[] }) => { signal.throwIfAborted(); for (const m of made.media) library.set(m.id, m); project = made.project; };
  const voiceFor = (s: Step): Voice => ({ language: s.language ?? (s.text ? e.scriptOf(s.text, script) : script), speaker: s.speaker ?? w.written?.speaker ?? speakerOf(project, library, ears) });
  for (const s of steps.filter((s) => s.do === "narrate")) if (s.text) { step("Recording"); keep(await narrate(project, s.text, s.from ?? 0, voiceFor(s), s.emotion ?? "warm", signal)); }
  if (quick.length) { step(nameOf(quick[0])); project = applySteps(project, quick, script, Object.fromEntries([...library.values()].filter((m) => m.seconds).map((m) => [m.id, m.seconds]))); }
  for (const s of slow.flatMap((kind) => steps.filter((x) => x.do === kind))) {
    if (s.do === "pauses") { step("Cutting the pauses"); project = tighten(project, ears); }
    if (s.do === "captions") { step("Writing captions"); project = await caption(s.latin === undefined ? project : { ...project, latin: s.latin || undefined }, ears, s.other ?? s.language, signal); }
    if (s.do === "voice") {
      if (w.way === "written") throw new Error("To change this voice, open Voice and pick another one. The words are written again to match.");
      step("Recording the voice"); keep(await revoice(project.sounds.some(e.stands) ? e.showVersion(project, "own") : project, ears, voiceFor(s), signal));
    }
    if (s.do === "direct") {
      const lines = e.linesOf(project).filter((l) => s.id === "all" || l.id === s.id);
      if (!lines.length) throw new Error("There's no AI voice in this video to direct. Your own voice stays as you said it.");
      for (const [n, l] of lines.entries()) { step(`Performing line ${n + 1} of ${lines.length} again`); keep(await direct(project, l.id, { emotion: s.emotion, delivery: s.pace, text: s.id === "all" ? undefined : s.text }, l.by && !l.by.own ? { language: l.by.language, speaker: l.by.speaker, voice: l.by.voice } : voiceFor({ ...s, language: script }), signal)); }
    }
    signal.throwIfAborted();
  }
  return { work: { ...w, project, ears }, say: reply.say, did };
}

/** A picture of one moment, with the words from the start on it. Captions stay off, because half a sentence makes a poor cover. */
export async function coverOf(w: Work, library: Library, at: number, small: boolean): Promise<Blob> {
  const { project: p } = w, [width, height] = e.sizes[p.shape], stage = new Stage(library), screen = document.createElement("canvas"), scale = small ? 0.3 : 1;
  screen.width = Math.round(width * scale); screen.height = Math.round(height * scale);
  const title = !p.off?.title && (p.texts.find((t) => t.id === w.hook) ?? p.texts.find((t) => t.role === "title"));
  try {
    // Held still in the middle of its time, so it's drawn as it looks once it has arrived.
    await stage.draw(screen, { ...p, off: undefined, sounds: [], texts: title ? [{ ...title, start: Math.max(0, at - 1.5), length: 4 }] : [] }, at);
    return await new Promise((done, fail) => screen.toBlob((b) => b ? done(b) : fail(new Error("The cover couldn't be saved.")), "image/jpeg", small ? 0.8 : 0.92));
  } finally { stage.close(); }
}
export type { Word };
