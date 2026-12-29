import { z } from "zod";
import { beatTimes, measure } from "./listen.ts";
import { call, Meter, SarvamError } from "./sarvam.ts";
import { inTurn } from "./turns.ts";
import { voices } from "./voices.ts";
import type { Beat, Delivery, Emotion, Language } from "./types.ts";

// The model understands only its own tags. Cold has none: the angry tag raised a voice by five semitones, and a threat
// is low. So a cold beat is said plainly, lower and slower, and only the last of several hardens.
const tags: Record<Emotion, string> = {
  calm: "", cold: "", warm: "happy", joyful: "happy", sad: "sad", angry: "angry",
  afraid: "fear", unsure: "confused", whisper: "whisper", shout: "shout",
};
const soundTags = { none: "", laugh: "[LAUGH] ", cry: "[CRY] ", sigh: "[SIGH] " };

export const rate = 24000;
const response = z.object({ audios: z.array(z.string()).min(1), warnings: z.array(z.unknown()).nullish().catch(null) });

/** Takes the sound out of a WAV file. 16-bit, one channel. */
export function samples(wav: Buffer): Buffer {
  if (wav.toString("ascii", 0, 4) !== "RIFF") throw new SarvamError("unreadable");
  for (let at = 12; at + 8 <= wav.length;) {
    const size = wav.readUInt32LE(at + 4);
    if (wav.toString("ascii", at, at + 4) === "data") {
      const end = Math.min(at + 8 + size, wav.length);
      return wav.subarray(at + 8, end - ((end - at) % 2));
    }
    at += 8 + size + (size % 2);
  }
  throw new SarvamError("unreadable");
}

/** Sound sent by a browser. Null unless it is exactly the kind our recorder makes. */
export function recorded(file: Buffer | null, hz: number, least: number, most: number): Buffer | null {
  if (!file || file.length < 44 || file.toString("ascii", 0, 4) !== "RIFF" || file.toString("ascii", 12, 16) !== "fmt ") return null;
  if (file.readUInt16LE(20) !== 1 || file.readUInt16LE(22) !== 1 || file.readUInt32LE(24) !== hz || file.readUInt16LE(34) !== 16) return null;
  try {
    const sound = samples(file);
    const seconds = sound.length / 2 / hz;
    return seconds >= least && seconds <= most ? sound : null;
  } catch {
    return null;
  }
}

export function wav(sound: Buffer, hz = rate): Buffer {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0); head.writeUInt32LE(36 + sound.length, 4); head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(hz, 24); head.writeUInt32LE(hz * 2, 28);
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34);
  head.write("data", 36); head.writeUInt32LE(sound.length, 40);
  return Buffer.concat([head, sound]);
}

/** Longer than this, with its tags, and the model refuses it. */
const most = 480;

/**
 * What goes in each request. Beats stay together, because joining separate clips makes the pitch leap between them, like
 * two different people. A whisper is the exception: by its second sentence it turns into plain speech, however often the
 * tag is repeated. It has no pitch to leap, so each whispered beat is recorded alone and joined again.
 */
export function parts(beats: Beat[]): Beat[][] {
  const out: Beat[][] = [];
  for (const beat of beats) {
    const last = out.at(-1);
    const joins = last && beat.emotion !== "whisper" && last.at(-1)!.emotion !== "whisper" && script([...last, beat]).length <= most;
    if (joins) last.push(beat); else out.push([beat]);
  }
  return out;
}

/** The words of one request, with their tags. A blank line where the feeling turns gives it a longer pause, unless the line is a rush. */
export function script(beats: Beat[], delivery: Delivery = "open") {
  const turn = delivery === "rush" ? " " : "\n\n";
  let open = "", text = "";
  beats.forEach((beat, i) => {
    const hardens = beat.emotion === "cold" && beats[i - 1]?.emotion === "cold" && i === beats.length - 1;
    const tag = hardens ? "angry" : tags[beat.emotion];
    if (tag !== open) {
      if (i) text = `${text.trimEnd()}${open && `</${open}>`}${turn}`;
      if (tag) text += `<${tag}>`;
      open = tag;
    }
    text += `${soundTags[beat.sound]}${beat.acted} `;
  });
  return text.trim();
}

/** Coldness sits low and takes its time. Anger lifts a voice until it turns shrill, so lowering it a little keeps the weight. */
export function settings(beats: Beat[], delivery: Delivery, speaker: "man" | "woman") {
  const cold = beats.some((b) => b.emotion === "cold"), hard = beats.some((b) => b.emotion === "angry" || b.emotion === "shout");
  const pace = { held: 0.9, open: 1, rush: 1.12 }[delivery];
  return {
    pace: cold && !hard && delivery === "open" ? 0.92 : pace,
    pitch: cold ? -0.25 : !hard ? 0 : speaker === "man" ? -0.2 : -0.1,
  };
}

type Line = { plain?: boolean; beats: Beat[]; delivery: Delivery; speaker: "man" | "woman"; language: Language };

/** Below this a recording sounds read, not acted. Set from 190 of our own recordings. A cold or calm voice is meant to hold still. */
const alive = 4.2, steady = 3.4;
/** Above this share of voiced sound, a whisper has become talking. */
const talking = 0.55;

type Kind = "whisper" | "cold" | "acted";
const kindOf = (beats: Beat[]): Kind => beats.every((b) => b.emotion === "whisper") ? "whisper" : beats.every((b) => b.emotion === "cold" || b.emotion === "calm") ? "cold" : "acted";

/** False for a recording that doesn't do what was asked, or is so long that the voice must have wandered off the script. */
export const good = (sound: Buffer, letters: number, kind: Kind = "acted") => {
  const { life, voiced, level } = measure(sound);
  if (level === -90) return false;
  return (kind === "whisper" ? voiced <= talking : life >= (kind === "cold" ? steady : alive)) && sound.length / 2 / rate < 1.5 + letters * 0.2;
};

/** Pays for a second recording only when the first one isn't good enough. */
async function best(record: () => Promise<Buffer>, letters: number, kind: Kind = "acted"): Promise<Buffer> {
  const first = await record();
  if (good(first, letters, kind)) return first;
  const second = await record().catch(() => null);
  return second ? pick([first, second], kind)! : first;
}

const bytes = (seconds: number) => Math.round(seconds * rate) * 2;
/** Turns part of a recording up or down in place, easing in and out so that it can't be heard. Never past full scale. */
function gain(sound: Buffer, db: number, from = 0, to = sound.length) {
  const by = 10 ** (db / 20), ease = bytes(0.06);
  for (let i = from; i + 1 < to; i += 2) {
    const near = Math.min(1, from ? (i - from) / ease : 1, to < sound.length ? (to - i) / ease : 1);
    sound.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(sound.readInt16LE(i) * (1 + (by - 1) * near)))), i);
  }
}

/** A clip without the silence at its ends. */
function trim(sound: Buffer) {
  const step = bytes(0.01), quiet = (at: number) => {
    let power = 0;
    for (let i = at; i < at + step; i += 2) power += (sound.readInt16LE(i) / 32768) ** 2;
    return power / (step / 2) < 1e-5; // -50 dB
  };
  let from = 0, to = sound.length;
  while (from + step < to && quiet(from)) from += step;
  while (to - step > from && quiet(to - step)) to -= step;
  return sound.subarray(Math.max(0, from - bytes(0.06)), Math.min(sound.length, to + bytes(0.06)));
}

const whispered = -21;
/** Raise quiet syllables only as far as the loudest transient allows. */
function balanceWhisper(sound: Buffer) {
  let peak = 0;
  for (let i = 0; i < sound.length; i += 2) peak = Math.max(peak, Math.abs(sound.readInt16LE(i)));
  if (!peak) return;
  const headroom = 20 * Math.log10(32000 / peak);
  gain(sound, Math.max(-6, Math.min(9, headroom, whispered - measure(sound).level)));
}

/** Keep one timeline marker per original beat. Bound extra calls across the whole take. */
export function whisperPlan(beats: Beat[], language: Language) {
  const starts: number[] = [], expanded: Beat[] = [];
  let extra = 3;
  for (const beat of beats) {
    starts.push(expanded.length);
    if (beat.emotion !== "whisper" || !extra) { expanded.push(beat); continue; }
    const sentences = Array.from(new Intl.Segmenter(language, { granularity: "sentence" }).segment(beat.acted), s => s.segment.trim()).filter(Boolean);
    if (sentences.length < 2) { expanded.push(beat); continue; }
    const cuts = Math.min(extra, sentences.length - 1);
    extra -= cuts;
    const chunks = [...sentences.slice(0, cuts), sentences.slice(cuts).join(" ")];
    chunks.forEach((acted, i) => expanded.push({ ...beat, text: acted, acted, sound: i ? "none" : beat.sound }));
  }
  return { starts, expanded };
}
/** Joins the requests of one line, and gives it back its louds and quiets. The model makes everything but a whisper equally loud. */
export function assemble(clips: { sound: Buffer; beats: Beat[] }[], delivery: Delivery) {
  const loud = clips.some((c) => c.beats.some((b) => b.emotion === "shout")), pause = { held: 0.4, open: 0.28, rush: 0.12 }[delivery];
  const out: Buffer[] = [], times: number[] = [];
  let at = 0;
  clips.forEach((clip, n) => {
    const sound = Buffer.from(clips.length > 1 ? trim(clip.sound) : clip.sound), starts = beatTimes(sound, clip.beats.map((b) => b.text.length));
    // A whisper can come back too quiet to hear on a phone, and each one at a different level.
    if (kindOf(clip.beats) === "whisper") balanceWhisper(sound);
    // Next to a shout everything else steps back, or the shout is only higher, not bigger.
    else if (loud) clip.beats.forEach((b, i) => b.emotion !== "shout" && b.emotion !== "angry" && gain(sound, -3.5, bytes(starts[i]), i + 1 < starts.length ? bytes(starts[i + 1]) : sound.length));
    if (n) { out.push(Buffer.alloc(bytes(pause))); at += pause; }
    times.push(...starts.map((t, i) => Number((at + (n || i ? t : 0)).toFixed(2))));
    out.push(sound);
    at += sound.length / 2 / rate;
  });
  return { sound: Buffer.concat(out), times };
}

const length = (beats: Beat[]) => beats.reduce((sum, b) => sum + b.text.length, 0);
const finish = (sound: Buffer, beats: Beat[]) => ({ audio: wav(sound), times: beatTimes(sound, beats.map((b) => b.text.length)) });

/**
 * Performs a line in one of our voices with Sarvam's latest TTS model. Falls back to Bulbul, the public model, same speaker.
 * `once` skips the second try: narration is meant to be calm, so a calm recording isn't a bad one.
 */
export async function perform({ plain, beats, delivery, speaker, language }: Line, voice: string, meter: Meter, once = false) {
  const main = process.env.SARVAM_TTS_MODEL?.trim();
  const backup = process.env.SARVAM_TTS_BACKUP_MODEL?.trim() || "bulbul:v4-flash";
  const record = async (model: string, text: string, timeout: number, some: Beat[]) => {
    const start = Date.now();
    const result = response.parse(await call("/text-to-speech", {
      model, text, language_code: language, speaker: voice,
      ...settings(some, delivery, speaker), speech_sample_rate: rate, output_audio_codec: "wav",
    }, timeout));
    meter.add("speak", Date.now() - start, (text.length * 2) / 1000);
    // Such as a tag it had to change. The sound still comes back.
    if (result.warnings?.length) console.warn("voice warnings", result.warnings.length);
    return samples(Buffer.from(result.audios[0], "base64"));
  };

  if (main) {
    try {
      const { starts, expanded } = whisperPlan(beats, language);
      const clips = await Promise.all(parts(expanded).map(async (some) => {
        const take = () => inTurn(() => record(main, plain ? some.map(b => b.acted).join(" ") : script(some, delivery), 60_000, some));
        const sound = once ? await take() : await best(take, length(some), kindOf(some));
        if (measure(sound).level === -90) throw new SarvamError("unreadable");
        return { beats: some, sound };
      }));
      const { sound, times } = assemble(clips, delivery);
      return { audio: wav(sound), sound, times: starts.map(i => times[i]), usedBackup: false };
    } catch (error) {
      // A key that may no longer use this model can still use the public one, which reports its own error if it can't.
      if (error instanceof SarvamError && error.kind === "credits") throw error;
    }
  }
  const sound = await record(backup, beats.map((b) => b.acted).join(" "), 30_000, beats);
  if (measure(sound).level === -90) throw new SarvamError("unreadable");
  return { ...finish(sound, beats), sound, usedBackup: true };
}

/** Sarvam Bulbul, text to speech. Reads one of our questions aloud. A plain, friendly voice is right here, so the cheaper model does it. */
export async function say(text: string, language: Language, meter: Meter) {
  const start = Date.now();
  const result = response.parse(await call("/text-to-speech", {
    model: process.env.SARVAM_TTS_BACKUP_MODEL?.trim() || "bulbul:v4-flash",
    text, language_code: language, speaker: voices[language].woman[0].id, speech_sample_rate: rate, output_audio_codec: "wav",
  }, 30_000));
  meter.add("say", Date.now() - start, (text.length * 2) / 1000);
  return Buffer.from(result.audios[0], "base64");
}

const cloned = z.object({ audio_b64: z.string().min(1) });

/**
 * Sarvam voice cloning. Performs a line in an actor's own voice. The clip goes along with each request, so no copy
 * of the voice is saved at Sarvam or with us. The clone takes its mood from the clip, not from tags.
 */
export async function performAs(clip: Buffer, { beats, delivery, language }: Line, meter: Meter, { once = false, clean = false } = {}) {
  const text = beats.map((b) => b.acted).join(" ");
  const record = async () => {
    const form = new FormData();
    form.set("ref_audio", new Blob([new Uint8Array(wav(clip))], { type: "audio/wav" }), "voice.wav");
    form.set("text", text);
    form.set("language_code", language);
    form.set("pace", String(settings(beats, delivery, "man").pace));
    form.set("speech_sample_rate", String(rate));
    form.set("output_audio_codec", "wav");
    // Takes music and street noise out of the clip, so they aren't copied along with the voice.
    if (clean) form.set("remove_background_noise", "true");
    const start = Date.now();
    const result = cloned.parse(await call("/voices/clone", form, 60_000));
    meter.add("clone", Date.now() - start, (text.length * 2) / 1000);
    return samples(Buffer.from(result.audio_b64, "base64"));
  };
  const sound = once ? await record() : await best(record, length(beats));
  return { ...finish(sound, beats), sound };
}

export function pick(takes: Buffer[], kind: Kind = "acted"): Buffer | undefined {
  if (takes.length < 2) return takes[0];
  const [short, long] = [...takes].sort((a, b) => a.length - b.length);
  const a = measure(short), b = measure(long);
  if (a.level === -90) return long;
  if (b.level === -90) return short;
  // A much longer take usually means the voice wandered off the script.
  if (long.length > short.length * 1.5) return short;
  if (kind === "whisper") return b.voiced < a.voiced ? long : short;
  return b.life > a.life ? long : short;
}
