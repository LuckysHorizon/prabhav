import { z } from "zod";
import { beatTimes, life } from "./listen.ts";
import { call, Meter, SarvamError } from "./sarvam.ts";
import { inTurn } from "./turns.ts";
import { voices } from "./voices.ts";
import type { Beat, Delivery, Emotion, Language } from "./types.ts";

// The model understands only its own tags. A beat without one sounds read, not acted, so every beat gets one.
const tags: Record<Emotion, string> = {
  cold: "angry", warm: "happy", joyful: "happy", sad: "sad", angry: "angry",
  afraid: "fear", unsure: "confused", whisper: "whisper", shout: "shout",
};
const soundTags = { none: "", laugh: "[LAUGH] ", cry: "[CRY] ", sigh: "[SIGH] " };

export const rate = 24000;
const response = z.object({ audios: z.array(z.string()).min(1) });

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

/**
 * The whole line goes to the voice in one piece. Joining separate clips made the
 * pitch leap by an octave between beats, like two different people.
 */
export function script(beats: Beat[]) {
  let open = "", text = "", wasCold = false;
  for (const beat of beats) {
    // cold and angry share a tag, so anger after coldness has to climb further to be heard.
    const tag = beat.emotion === "angry" && wasCold ? "shout" : tags[beat.emotion];
    if (tag !== open) {
      if (open) text = `${text.trimEnd()}</${open}> `;
      text += `<${tag}>`;
      open = tag;
    }
    wasCold ||= beat.emotion === "cold";
    text += `${soundTags[beat.sound]}${beat.acted} `;
  }
  return text.trim();
}

/** Anger lifts a voice until it turns shrill. Lowering it a little keeps the weight. */
export function settings(beats: Beat[], delivery: Delivery, speaker: "man" | "woman") {
  const hard = beats.some((b) => ["cold", "angry", "shout"].includes(b.emotion));
  const depth = speaker === "man" ? 0.2 : 0.1;
  return {
    pace: { held: 0.9, open: 1, rush: 1.12 }[delivery],
    pitch: hard ? -depth : 0,
  };
}

type Line = { beats: Beat[]; delivery: Delivery; speaker: "man" | "woman"; language: Language };

/** Below this a recording sounds read, not acted. Set from 190 of our own recordings. */
const alive = 4.2;

/** False for a recording that is flat, or so long that the voice must have wandered off the script. */
export const good = (sound: Buffer, letters: number) =>
  life(sound) >= alive && sound.length / 2 / rate < 1.5 + letters * 0.2;

/** Pays for a second recording only when the first one isn't good enough. */
async function best(record: () => Promise<Buffer>, letters: number): Promise<Buffer> {
  const first = await record();
  if (good(first, letters)) return first;
  const second = await record().catch(() => null);
  return second ? pick([first, second])! : first;
}

const length = (beats: Beat[]) => beats.reduce((sum, b) => sum + b.text.length, 0);
const finish = (sound: Buffer, beats: Beat[]) => ({ audio: wav(sound), times: beatTimes(sound, beats.map((b) => b.text.length)) });

/**
 * Performs a line in one of our voices with Sarvam's latest TTS model. Falls back to Bulbul, the public model, same speaker.
 * `once` skips the second try: narration is meant to be calm, so a calm recording isn't a bad one.
 */
export async function perform({ beats, delivery, speaker, language }: Line, voice: string, meter: Meter, once = false) {
  const main = process.env.SARVAM_TTS_MODEL?.trim();
  const backup = process.env.SARVAM_TTS_BACKUP_MODEL?.trim() || "bulbul:v4-flash";
  const record = async (model: string, text: string, timeout: number) => {
    const start = Date.now();
    const result = response.parse(await call("/text-to-speech", {
      model, text, language_code: language, speaker: voice,
      ...settings(beats, delivery, speaker), speech_sample_rate: rate, output_audio_codec: "wav",
    }, timeout));
    meter.add("speak", Date.now() - start, (text.length * 2) / 1000);
    return samples(Buffer.from(result.audios[0], "base64"));
  };

  let sound: Buffer | undefined;
  if (main) {
    const text = script(beats);
    try {
      const take = () => inTurn(() => record(main, text, 60_000));
      sound = once ? await take() : await best(take, length(beats));
    } catch (error) {
      if (error instanceof SarvamError && ["setup", "credits"].includes(error.kind)) throw error;
    }
  }
  const usedBackup = !sound;
  sound ??= await record(backup, beats.map((b) => b.acted).join(" "), 30_000);
  return { ...finish(sound, beats), sound, usedBackup };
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

export function pick(takes: Buffer[]): Buffer | undefined {
  if (takes.length < 2) return takes[0];
  const [short, long] = [...takes].sort((a, b) => a.length - b.length);
  // A much longer take usually means the voice wandered off the script.
  if (long.length > short.length * 1.5) return short;
  return life(long) > life(short) ? long : short;
}
