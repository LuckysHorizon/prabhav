// Writes real scenes, performs every take, and measures how alive it sounds.
// node --env-file=.env.local evals/voices.ts <folder>
import { writeFileSync } from "node:fs";
import { life } from "../lib/listen.ts";
import { Meter } from "../lib/sarvam.ts";
import type { SceneInput } from "../lib/types.ts";
import { perform, samples, script } from "../lib/voice.ts";
import { voices } from "../lib/voices.ts";
import { writeTakes } from "../lib/writing.ts";

const scenes: SceneInput[] = [
  { language: "te-IN", speaker: "man", place: "everyday", mood: "any", answers: [], scene: "ఒక action scene. Hero ఒక్కడే, villains ఇరవై మంది. Hero ఇప్పుడే villain తమ్ముడిని కొట్టాడు. ఇప్పుడు villain gang తో వచ్చి చుట్టుముట్టాడు. Hero కి భయం లేదు." },
  { language: "te-IN", speaker: "woman", place: "everyday", mood: "any", answers: [], scene: "A mother sees her son off at a village bus stand at 5 am. He is leaving for Dubai for three years. She has packed him pickle. She refuses to cry in front of him." },
  { language: "hi-IN", speaker: "man", place: "everyday", mood: "any", answers: [], scene: "एक शादी में villain बिना बुलाए आ जाता है. दुल्हन के पिता ने उसे दस साल पहले धोखा दिया था. Villain एक लड्डू उठाता है और बोलता है." },
];
const meter = new Meter();
await Promise.all(scenes.map(async (scene, n) => {
  const { takes } = await writeTakes(scene, meter);
  await Promise.all(takes.map(async (take, i) => {
    const voice = voices[scene.language][scene.speaker][0].id;
    const start = Date.now();
    const r = await perform({ ...take, ...scene }, voice, meter);
    writeFileSync(`${process.argv[2]}/${n}-${i}.wav`, r.audio);
    console.log(`${n}-${i} ${take.delivery} life ${life(samples(r.audio)).toFixed(1)} ${((Date.now() - start) / 1000).toFixed(1)}s of ${((r.audio.length - 44) / 48000).toFixed(1)}s, beats ${r.times} ${r.usedBackup ? "BACKUP" : ""}\n    ${script(take.beats)}\n    ${take.note}`);
  }));
}));
console.log(`Rs ${meter.rupees.toFixed(2)}`);
