import { readFileSync } from "node:fs";
import { languageCodes } from "../lib/types.ts";
import { prompts } from "../lib/lab-lines.ts";
import { Meter } from "../lib/sarvam.ts";
import { hearWords } from "../lib/hear.ts";
import { match } from "../lib/revoice.ts";
import { samples, rate } from "../lib/voice.ts";
import catalog from "../public/audition/catalog.json" with { type: "json" };

const meter = new Meter();
for (const language of languageCodes) {
  for (const track of catalog[language].tracks) {
    const pcm = samples(readFileSync("public" + track.audio));
    const result = await hearWords(pcm, rate, meter, language);
    const lines = Array.from(new Intl.Segmenter(language, {granularity:"sentence"}).segment(prompts[language]), s => s.segment);
    console.log(language, track.times.length, match(lines,result.words) ? "aligned" : "review", result.words.map(w => w.text).join(" "));
  }
}
console.log("Estimated rupees", meter.rupees);
