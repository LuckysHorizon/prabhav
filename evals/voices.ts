// Checks every voice we offer works, and estimates its pitch: node --env-file=.env.local evals/voices.ts <folder>
import { writeFileSync } from "node:fs";
import { Meter } from "../lib/sarvam.ts";
import type { Beat, Language } from "../lib/types.ts";
import { perform, samples } from "../lib/voice.ts";
import { voices } from "../lib/voices.ts";

const lines: Record<Language, string[]> = {
  "te-IN": ["ఇరవై మంది చుట్టుముట్టారు...", "ఈ రోజు రష్ కాస్త తక్కువే."],
  "hi-IN": ["लड्डू टूटा नहीं है...", "बस आपका हाथ काँप गया।"],
  "ta-IN": ["நீங்க இறங்கிட்டா...", "இந்த சீட் எனக்கு ரொம்ப பெரிசா இருக்கும்."],
  "en-IN": ["You came with men...", "I came with your time."],
};

function pitch(pcm: Buffer) {
  const found: number[] = [];
  const size = 1200;
  for (let at = 0; at + (size + 400) * 2 < pcm.length; at += 4800) {
    const x = Array.from({ length: size + 400 }, (_, i) => pcm.readInt16LE(at + i * 2));
    let energy = 0;
    for (let i = 0; i < size; i++) energy += x[i] ** 2;
    if (energy / size < 4e5) continue;
    let best = 0, lag = 0;
    for (let l = 70; l < 340; l++) {
      let a = 0, b = 0;
      for (let i = 0; i < size; i += 2) { a += x[i] * x[i + l]; b += x[i + l] ** 2; }
      const c = a / Math.sqrt((energy / 2) * b || 1);
      if (c > best) { best = c; lag = l; }
    }
    if (best > 0.6) found.push(24000 / lag);
  }
  return Math.round(found.sort((a, b) => a - b)[found.length >> 1] ?? 0);
}

const meter = new Meter();
await Promise.all(Object.entries(voices).flatMap(([language, by]) =>
  Object.entries(by).flatMap(([who, list]) => list.map(async (voice) => {
    const [first, second] = lines[language as Language];
    const beats: Beat[] = [
      { text: first, emotion: "whisper", sound: "none", pace: "slow" },
      { text: second, emotion: "angry", sound: "none", pace: "normal" },
    ];
    const start = Date.now();
    try {
      const r = await perform(beats, voice.id, language as Language, meter);
      writeFileSync(`${process.argv[2]}/${language}-${voice.id}.wav`, r.audio);
      console.log(`${language} ${who.padEnd(5)} ${voice.id.padEnd(24)} ${pitch(samples(r.audio))} Hz  ${((Date.now() - start) / 1000).toFixed(1)}s  audio ${((r.audio.length - 44) / 48000).toFixed(1)}s  beats ${r.times}  ${r.usedBackup ? "BACKUP" : "main"}`);
    } catch (e) { console.log(`${language} ${who} ${voice.id} FAILED ${e}`); }
  }))));
console.log(`Rs ${meter.rupees.toFixed(2)}`);
