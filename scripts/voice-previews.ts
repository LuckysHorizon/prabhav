// Records every voice once in each language it is offered in, so people can hear a voice before they choose it.
// node --env-file=.env.local scripts/voice-previews.ts [language …]
// Needs ffmpeg, on the path or in FFMPEG. Recordings that are already there are kept.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import { rewrite } from "../lib/recast.ts";
import { Meter } from "../lib/sarvam.ts";
import type { Beat, Language } from "../lib/types.ts";
import { languageCodes } from "../lib/types.ts";
import { perform } from "../lib/voice.ts";
import { previewOf, voices } from "../lib/voices.ts";

/** A welcome that turns into a hurt question, so both sides of a voice are heard. */
const words = ["You came! I waited so long for you!", "But why did you lie to me?"];
const meter = new Meter(), wanted = process.argv.slice(2) as Language[];
const own: Partial<Record<Language, string[]>> = { "te-IN": ["వచ్చావా! నీ కోసం ఎంతసేపు ఎదురుచూశానో!", "కానీ నాతో ఎందుకు అబద్ధం చెప్పావు?"], "en-IN": words };
for (const language of wanted.length ? wanted : languageCodes) for (const speaker of ["man", "woman"] as const) {
  const jobs = voices[language][speaker].map(({ id }) => ({ id, file: `public${previewOf(language, id)}` })).filter((j) => !existsSync(j.file));
  if (!jobs.length) continue;
  mkdirSync(`public/voices/${language}`, { recursive: true });
  const lines = own[language] ?? (await rewrite({ lines: words.map((text) => ({ text, seconds: 3 })), from: "en-IN", to: language, speaker }, meter)).map((l) => l.text);
  const beats: Beat[] = lines.map((text, i) => ({ text, acted: text, emotion: i ? "angry" : "joyful", sound: "none" }));
  console.log(language, speaker, lines.join(" "));
  await Promise.all([0, 1].map(async () => {
    for (let j; (j = jobs.shift());) {
      const made = await perform({ beats, delivery: "open", speaker, language }, j.id, meter).catch(() => null);
      if (!made) { console.log("  refused:", j.id); continue; }
      if (made.usedBackup) { console.log("  skipped, the main voice was busy:", j.id); continue; }
      const wav = `${j.file}.wav`;
      writeFileSync(wav, made.audio);
      execFileSync(process.env.FFMPEG || "ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-b:a", "48k", j.file]);
      unlinkSync(wav);
    }
  }));
}
console.log(`Rs ${meter.rupees.toFixed(2)}`);
