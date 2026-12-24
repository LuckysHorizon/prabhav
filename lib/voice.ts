import { z } from "zod";
import { call, Meter, SarvamError } from "./sarvam.ts";
import type { Beat, Emotion, Language } from "./types.ts";

// The model understands only its own tags. cold and warm have none: they are played through pace.
const tags: Record<Emotion, string> = {
  cold: "", warm: "", joyful: "<happy>", sad: "<sad>", angry: "<angry>",
  afraid: "<fear>", unsure: "<confused>", whisper: "<whisper>", shout: "<shout>",
};
const soundTags = { none: "", laugh: "[LAUGH] ", cry: "[CRY] ", sigh: "[SIGH] " };
const paceOf = { slow: 0.88, normal: 1, fast: 1.12 };

const rate = 24000;
const response = z.object({ audios: z.array(z.string()).min(1) });

/** Takes the sound out of a WAV file, so several can be joined. 16-bit, one channel. */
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

/** Beats played the same way go together, so the line is not chopped up without a reason. */
export function group(beats: Beat[]) {
  const groups: { beats: Beat[]; from: Beat }[] = [];
  for (const beat of beats) {
    const last = groups.at(-1);
    if (last && last.from.emotion === beat.emotion && last.from.pace === beat.pace && beat.sound === "none") last.beats.push(beat);
    else groups.push({ beats: [beat], from: beat });
  }
  return groups;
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

async function speakGroup(model: string, tagged: boolean, voice: string, language: Language, g: ReturnType<typeof group>[number], meter: Meter) {
  const plain = g.beats.map((b) => b.text).join(" ");
  const text = tagged ? `${tags[g.from.emotion]}${soundTags[g.from.sound]}${plain}` : plain;
  const send = () => call("/text-to-speech", {
    model, text, language_code: language, speaker: voice,
    pace: paceOf[g.from.pace], speech_sample_rate: rate, output_audio_codec: "wav",
  }, tagged ? 60_000 : 30_000);
  const start = Date.now();
  const result = response.parse(await (tagged ? inTurn(send) : send()));
  meter.add("speak", Date.now() - start, (text.length * 2) / 1000);
  return samples(Buffer.from(result.audios[0], "base64"));
}

/** Performs a line. Falls back to the public voice, same speaker, if the main one fails. */
export async function perform(beats: Beat[], voice: string, language: Language, meter: Meter) {
  const groups = group(beats);
  const main = process.env.SARVAM_TTS_MODEL?.trim();
  const backup = process.env.SARVAM_TTS_BACKUP_MODEL?.trim() || "bulbul:v4-flash";
  const say = (model: string, tagged: boolean) =>
    Promise.all(groups.map((g) => speakGroup(model, tagged, voice, language, g, meter)));

  let parts: Buffer[];
  let usedBackup = !main;
  try {
    parts = main ? await say(main, true) : await say(backup, false);
  } catch (error) {
    if (!main || (error instanceof SarvamError && (error.kind === "setup" || error.kind === "credits"))) throw error;
    usedBackup = true;
    parts = await say(backup, false);
  }

  const pause = Buffer.alloc(Math.round(rate * 0.22) * 2);
  const times: number[] = []; // When each beat starts, in seconds
  let bytes = 0;
  const joined = parts.flatMap((part, i) => {
    const length = groups[i].beats.reduce((n, b) => n + b.text.length, 0);
    let before = 0;
    for (const b of groups[i].beats) {
      times.push(Number(((bytes + part.length * (before / length)) / 2 / rate).toFixed(2)));
      before += b.text.length;
    }
    const last = i === parts.length - 1;
    bytes += part.length + (last ? 0 : pause.length);
    return last ? [part] : [part, pause];
  });
  return { audio: wav(Buffer.concat(joined)), times, usedBackup };
}
