import { writeFileSync, mkdirSync } from "node:fs";
import { audition } from "../lib/audition.ts";
import { Meter } from "../lib/sarvam.ts";
import { languageCodes } from "../lib/types.ts";
import type { Pair } from "../lib/audition.ts";

const catalog: Record<string, Pair> = {};
for (const language of languageCodes) {
  const pair = await audition(new Meter(), undefined, language);
  const dir = "/audition/" + language;
  mkdirSync("public" + dir, { recursive: true });
  for (const [i, track] of pair.tracks.entries()) {
    writeFileSync("public" + dir + "/" + i + ".wav", Buffer.from(track.audio, "base64"));
    track.audio = dir + "/" + i + ".wav";
  }
  catalog[language] = pair;
  console.log(language, pair.calls, pair.rupees, pair.tracks.map(t => t.voiced));
}
writeFileSync("public/audition/catalog.json", JSON.stringify(catalog, null, 2) + "\n");
