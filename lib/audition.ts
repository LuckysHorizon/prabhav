import { measure } from "./listen.ts";
import { call, Meter, SarvamError } from "./sarvam.ts";
import { inTurn } from "./turns.ts";
import { rate, samples, script, wav, whisperPlan, assemble } from "./voice.ts";
import { voices } from "./voices.ts";

import { prompts } from "./lab-lines.ts";
import type { Language } from "./types.ts";
export async function audition(meter: Meter, signal?: AbortSignal, language: Language = "te-IN") {
  const model = process.env.SARVAM_TTS_MODEL?.trim();
  if (!model || model === (process.env.SARVAM_TTS_BACKUP_MODEL?.trim() || "bulbul:v4-flash")) throw new SarvamError("setup");
  const text = prompts[language], speaker = voices[language].woman[0].id;
  const beat = { text, acted: text, emotion: "whisper", sound: "none" } as const;
  const split = whisperPlan([beat], language).expanded;
  if (split.length !== 4) throw new Error("Expected four sentences");
  const start = Date.now();
  const clips = [];
  // Sequential calls keep a single lab session within one voice slot.
  for (const part of [beat, ...split]) {
    signal?.throwIfAborted();
    const input = script([part]), at = Date.now();
    const reply = await inTurn(() => {
      signal?.throwIfAborted();
      return call("/text-to-speech", { model, text: input, language_code: language, speaker, pace: 1, pitch: 0, speech_sample_rate: rate, output_audio_codec: "wav" }, 9500, 0);
    }, undefined, 1500) as { audios?: string[] };
    meter.add("audition", Date.now() - at, input.length * 0.002);
    const sound = samples(Buffer.from(reply.audios?.[0] ?? "", "base64"));
    if (measure(sound).level === -90 || sound.length > rate * 2 * 18) throw new SarvamError("unreadable");
    clips.push({ sound, beats: [part] });
  }
  const takes = [clips.slice(0, 1), clips.slice(1)].map(group => {
    const { sound, times } = assemble(group, "open");
    const { level, voiced } = measure(sound);
    let peak = 1;
    for (let i = 0; i < sound.length; i += 2) peak = Math.max(peak, Math.abs(sound.readInt16LE(i)));
    return { sound, level, voiced, peak, times };
  });
  const target = Math.min(...takes.map(t => t.level + 20 * Math.log10(31000 / t.peak)), -21);
  const tracks = takes.map(({ sound, level, voiced, times }) => {
    const gain = 10 ** ((target - level) / 20);
    for (let i = 0; i < sound.length; i += 2) sound.writeInt16LE(Math.round(sound.readInt16LE(i) * gain), i);
    return { audio: wav(sound).toString("base64"), seconds: sound.length / 48000, voiced: Math.round(voiced * 100), times };
  });
  return { tracks, speaker, ms: Date.now() - start, rupees: meter.rupees, calls: meter.calls.length };
}
export type Pair = Awaited<ReturnType<typeof audition>>;
