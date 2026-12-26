import { checked, finishedAt, flashes, nameOf, rowsOf, tools, type Call, type Report, type Row, type Tongue, type Tool } from "../../lib/access.ts";
import { arrange, roomAt, toText, toVtt, type Plan } from "../../lib/describe.ts";
import type { Heard as Spoken, Said } from "../../lib/revoice.ts";
import { captionOnly, languages, type CaptionOnly, type Drawn, type Language } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { described, stillsAt } from "../describe/film.ts";
import { hearVideo, recordCues, writeCues, type Cue, type Heard } from "../describe/work.ts";
import { json, send } from "../editor/jobs.ts";
import type { Clip, Source } from "../revoice/video.ts";
import { shoot } from "../studio/film.ts";
import { explain } from "../studio/stream.ts";
import { captioned, looksOf } from "./film.ts";

export type Made = { video: File; url: string; captions: File | null; text: File; seconds: number; longer: number; has: { captions: boolean; descriptions: boolean }; html: string };
/** Everything the agent has found and made for one video. */
export type Bench = {
  source: Source; heard?: Heard & { language?: Spoken | null }; look?: { language: Language; summary: string; cues: Cue[] };
  captions?: { language: Tongue; lines: Said[] }; voice?: { clips: Clip[]; cues: Cue[]; language: Language }; made: Made | null; report: Report;
};
export type Hooks = {
  signal: AbortSignal; canvas: HTMLCanvasElement;
  onReport: (report: Report) => void; onMade: (made: Made) => void; onPart: (part: number | null) => void;
  /** Shows a question, and waits for the person. */
  ask: (question: string, choices: string[]) => Promise<string>;
};

const tenth = (n: number) => Math.round(n * 10) / 10;
const need = (message: string) => { throw Object.assign(new Error(message), { ours: true }); };

const work: { [T in Tool]: (input: never, bench: Bench, hooks: Hooks) => Promise<object> } = {
  async listen(_: object, b, { signal }) {
    b.heard ??= b.source.sound ? await hearVideo(b.source, signal) : { words: [], lines: [] };
    const { lines, language } = b.heard;
    return { has_sound: Boolean(b.source.sound), language: language ? nameOf(language as Tongue) : null, language_code: language ?? null, lines: lines.map((l) => ({ from: tenth(l.from), to: tenth(l.to), text: l.text })) };
  },
  async look({ language }: { language: Language }, b, { signal }) {
    if (b.look?.language !== language) {
      b.heard ??= b.source.sound ? await hearVideo(b.source, signal) : { words: [], lines: [] };
      const written = await writeCues(b.source, b.heard, { language, about: "", waits: true }, signal);
      if (!written) need("There was no place for a description in this video.");
      b.look = { language, ...written! }; b.voice = undefined;
    }
    return { language, summary: b.look!.summary, shown: b.look!.cues.map((c) => ({ at: tenth(c.at), text: c.text, english: c.english, ...(c.sure ? {} : { unsure: true }) })) };
  },
  async look_closer({ at, question }: { at: number; question: string }, b, { signal }) {
    const moment = Math.min(at, b.source.seconds);
    return { at: tenth(moment), ...await send<{ answer: string }>("/api/describe/ask", json({ language: "en-IN", question, about: "", stills: await stillsAt(b.source, moment) }, signal)) };
  },
  async check_flashes(_: object, b, { signal }) {
    const { most, at, risky } = flashes(await looksOf(b.source, signal));
    return { most_flashes_in_one_second: most, risky, ...(most ? { at: tenth(at) } : {}) };
  },
  async report(input: Report, b, { onReport }) {
    const { report, refused } = checked(b.report, input, b.made?.has ?? null);
    b.report = report;
    onReport(report);
    return refused ? { problem: refused } : { shown: true };
  },
  async ask_person({ question, choices }: { question: string; choices: string[] }, _, { ask }) { return { answer: await ask(question, choices) }; },
  async write_captions({ language }: { language: Tongue }, b, { signal }) {
    const heard = b.heard;
    if (!heard) return need("Call listen first.");
    if (!heard.lines.length) return need("Nobody speaks in this video, so there is nothing to caption.");
    const from = heard.language ?? undefined;
    let lines = heard.lines;
    if (language !== from) {
      const texts = lines.map((l) => l.text.slice(0, 300));
      const put = language in captionOnly
        ? (await send<{ lines: string[] }>("/api/captions", json({ do: "translate", lines: texts, from: from ?? need("The language spoken isn't clear, so the captions can't be translated."), to: language }, signal))).lines
        : (await send<{ lines: { text: string }[] }>("/api/revoice/words", json({ lines: lines.map((l, i) => ({ text: texts[i], seconds: Math.min(90, Math.max(0.1, l.to - l.from)) })), from, to: language, speaker: "woman" }, signal))).lines.map((l) => l.text);
      lines = lines.map((l, i) => ({ ...l, text: put[i] }));
    }
    b.captions = { language, lines };
    return { language: nameOf(language), lines: lines.map((l) => ({ from: tenth(l.from), text: l.text })) };
  },
  async record_descriptions({ language, voice }: { language: Language; voice: "man" | "woman" }, b, hooks) {
    if (b.look?.language !== language) await work.look({ language } as never, b, hooks);
    const cues = [...b.look!.cues].sort((x, y) => x.at - y.at);
    if (!cues.length) return need("There was nothing sure enough to describe.");
    b.voice = { language, cues, clips: await recordCues(cues, { language, speaker: voice, voice: voices[language][voice][0].id }) };
    return { recorded: cues.length, language: nameOf(language) };
  },
  async make_video({ captions, descriptions }: { captions: boolean; descriptions: boolean }, b, { signal, canvas, onMade, onPart }) {
    if (!captions && !descriptions) return need("Choose captions, descriptions or both.");
    if (captions && !b.captions) return need("Call write_captions first.");
    if (descriptions && !b.voice) return need("Call record_descriptions first.");
    const { source } = b, words = b.heard?.words ?? [], cues = descriptions ? b.voice!.cues : [], clips = descriptions ? b.voice!.clips : [];
    const plan: Plan = arrange(cues.map((c, i) => ({ at: c.at, room: roomAt(words, c.at, source.seconds), long: clips[i].sound.length / clips[i].hz })), source.seconds, true);
    let film = await described(source, clips, plan), rows: Row[] = [];
    const tongue = b.captions?.language, drawn = tongue && (tongue in captionOnly ? captionOnly[tongue as CaptionOnly].drawn : tongue) as Drawn;
    if (captions) {
      // A caption leaves the screen when the picture stops to wait, so it doesn't sit under the description.
      rows = rowsOf(b.captions!.lines, source.height > source.width ? 22 : 40, source.seconds).map((r) => ({ ...r, to: plan.holds.find((h) => h.at > r.from && h.at < r.to)?.at ?? r.to }));
      film = await captioned(film, plan, rows, drawn!);
    }
    canvas.width = film.width; canvas.height = film.height;
    onPart(0);
    try {
      const { blob, kind } = await shoot(film, canvas, onPart, signal), name = source.name.replace(/\.\w+$/, "");
      const file = (text: string, end: string, type: string) => new File([text], `${name} ${end}`, { type });
      const made: Made = {
        video: new File([blob], `${name} (${[captions && "captions", descriptions && "descriptions"].filter(Boolean).join(" and ")}).${kind}`, { type: blob.type }), url: URL.createObjectURL(blob),
        captions: captions ? file(toVtt(rows.map((r) => ({ text: r.text, from: finishedAt(plan, r.from), to: finishedAt(plan, r.to, true) }))), "captions.vtt", "text/vtt") : null,
        text: file(toText(source.name, b.look?.summary ?? "", descriptions ? cues : b.look?.cues ?? [], captions ? b.captions!.lines : b.heard?.lines ?? []), "as text.txt", "text/plain"),
        seconds: film.seconds, longer: plan.holds.reduce((sum, h) => sum + h.long, 0), has: { captions, descriptions }, html: tongue ? (tongue in languages ? languages[tongue as Language] : captionOnly[tongue as CaptionOnly]).html : "en",
      };
      if (b.made) URL.revokeObjectURL(b.made.url);
      b.made = made;
      onMade(made);
      return { finished: true, seconds: tenth(made.seconds), longer_by: tenth(made.longer), captions, descriptions, files: ["video", ...(captions ? ["caption file"] : []), "text version"] };
    } finally { onPart(null); }
  },
};

/** Runs one tool the agent asked for. A failure goes back to the agent in words, so it can say so. */
export async function use(call: Call, bench: Bench, hooks: Hooks): Promise<{ id: string; output: string; failed: boolean }> {
  const reply = (output: object, failed = false) => ({ id: call.id, output: JSON.stringify(output).slice(0, 13_500), failed });
  const read = call.name in tools ? tools[call.name as Tool].safeParse(call.input) : null;
  if (!read) return reply({ problem: "There is no such tool." }, true);
  if (!read.success) return reply({ problem: `That input can't be used: ${read.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`.slice(0, 600) }, true);
  try { return reply(await work[call.name as Tool](read.data as never, bench, hooks)); }
  catch (error) {
    if (hooks.signal.aborted) throw error;
    // A limit ends the whole request. Anything else is for the agent to handle.
    if ((error as { status?: number }).status === 429) throw error;
    console.error(error);
    return reply({ problem: explain(error) }, true);
  }
}
