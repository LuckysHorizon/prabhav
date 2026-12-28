import { mkdirSync, writeFileSync } from "node:fs";
import { casting, pronounce, type Character } from "../lib/character.ts";
import { speak } from "../lib/recast.ts";
import { hearWords } from "../lib/hear.ts";
import { Meter } from "../lib/sarvam.ts";
import { measure } from "../lib/listen.ts";
import { rate } from "../lib/voice.ts";
import { voices } from "../lib/voices.ts";
const person: Character = { id: "host", name: "Host", cast: {} };
const meter = new Meter();
if (!process.env.SARVAM_TTS_MODEL?.trim() || process.env.SARVAM_TTS_MODEL === process.env.SARVAM_TTS_BACKUP_MODEL) throw Error("Beta required");
const dir = "evals/results/character-check";
mkdirSync(dir, { recursive: true });
for (const [language, text, spoken] of [
  ["te-IN", "ఈ రోజు Prabhav గురించి మాట్లాడుకుందాం.", "ప్రభావ్"],
  ["hi-IN", "आज हम Prabhav की बात करेंगे।", "प्रभाव"],
  ["ta-IN", "இன்று Prabhav பற்றி பேசலாம்.", "பிரபாவ்"]
] as const) {
  const cast = casting(person, language, { voice: voices["te-IN"].woman.find(v => v.name === "Simran")!.id, speaker: "woman" });
  person.cast[language] = cast;
  for (const fix of [false,true]) {
    const words = pronounce(text, fix ? [{ written: "Prabhav", spoken }] : []);
    const result = await speak({ lines: [{text: words, emotion:"warm"}], language, speaker: cast.speaker, voice: cast.voice, delivery: cast.pace }, meter);
    if (result.usedBackup) throw Error("Backup excluded");
    writeFileSync(dir + "/" + language + (fix ? "-fixed" : "-base") + ".wav", result.audio);
    const pcm = result.audio.subarray(44);
    const heard = await hearWords(pcm,rate,meter,language);
    console.log(language, cast.voice, words, "→", heard.words.map(w=>w.text).join(" "), measure(pcm).level.toFixed(1), "dB");
  }
}
console.log(meter.rupees);
