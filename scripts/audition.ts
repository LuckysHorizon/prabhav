import { writeFileSync, mkdirSync } from "node:fs";
import { audition } from "../lib/audition.ts";
import { Meter } from "../lib/sarvam.ts";
const pair = await audition(new Meter());
mkdirSync("public/audition", { recursive: true });
for (const [i, track] of pair.tracks.entries()) {
  writeFileSync("public/audition/" + i + ".wav", Buffer.from(track.audio, "base64"));
  track.audio = "/audition/" + i + ".wav";
}
writeFileSync("public/audition/pair.json", JSON.stringify(pair));
console.log(pair);
