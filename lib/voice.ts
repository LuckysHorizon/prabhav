import { z } from "zod";
import { beatTimes, life } from "./listen.ts";
import { call, Meter, SarvamError } from "./sarvam.ts";
import type { Beat, Delivery, Emotion, Language } from "./types.ts";

// The model understands only its own tags. A beat without one sounds read, not acted, so every beat gets one.
const tags: Record<Emotion, string> = {
  cold: "angry", warm: "happy", joyful: "happy", sad: "sad", angry: "angry",
  afraid: "fear", unsure: "confused", whisper: "whisper", shout: "shout",
};
const soundTags = { none: "", laugh: "[LAUGH] ", cry: "[CRY] ", sigh: "[SIGH] " };

const rate = 24000;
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

export function wav(sound: Buffer): Buffer {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0); head.writeUInt32LE(36 + sound.length, 4); head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28);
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

// Sarvam allows the main voice only four requests at a time for the whole account.
let free = 4;
const waiting: (() => void)[] = [];
async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (free > 0) free--;
  else await new Promise<void>((next) => waiting.push(next));
  try {
    return await work();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else free++;
  }
}

type Line = { beats: Beat[]; delivery: Delivery; speaker: "man" | "woman"; language: Language };

/** Records a line twice and keeps the more alive take. Falls back to the public voice, same speaker. */
export async function perform({ beats, delivery, speaker, language }: Line, voice: string, meter: Meter) {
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
    const tries = await Promise.allSettled([0, 1].map(() => inTurn(() => record(main, text, 60_000))));
    sound = pick(tries.flatMap((t) => (t.status === "fulfilled" ? [t.value] : [])));
    const failed = tries.find((t) => t.status === "rejected");
    if (!sound && failed?.reason instanceof SarvamError && ["setup", "credits"].includes(failed.reason.kind)) throw failed.reason;
  }
  const usedBackup = !sound;
  sound ??= await record(backup, beats.map((b) => b.acted).join(" "), 30_000);
  return { audio: wav(sound), times: beatTimes(sound, beats.map((b) => b.text.length)), usedBackup };
}

export function pick(takes: Buffer[]): Buffer | undefined {
  if (takes.length < 2) return takes[0];
  const [short, long] = [...takes].sort((a, b) => a.length - b.length);
  // A much longer take usually means the voice wandered off the script.
  if (long.length > short.length * 1.5) return short;
  return life(long) > life(short) ? long : short;
}
