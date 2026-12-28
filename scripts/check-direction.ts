import assert from "node:assert/strict";
import { audition } from "../lib/audition.ts";
import { Meter } from "../lib/sarvam.ts";
import { speak } from "../lib/recast.ts";
import { narrations } from "../lib/revoice.ts";
import { voices } from "../lib/voices.ts";

const meter = new Meter();
const pair = await audition(meter);
console.table(pair.tracks.map(({ seconds, voiced }) => ({ seconds, voiced })));
for (const narration of [undefined, ...narrations]) {
  const result = await speak({
    language: "hi-IN", speaker: "woman", voice: voices["hi-IN"].woman[0].id, narration,
    lines: [{ text: narration ? "दीदी मेज़ पर दो कप रखती हैं।" : "मैंने तुम्हें बहुत याद किया।", emotion: narration ? "warm" : "sad" }],
  }, meter);
  console.log(narration ?? "sad with sigh", result.matched, result.spans);
  assert.equal(result.usedBackup, false);
  assert.ok(result.matched);
}
console.log("Estimated rupees", meter.rupees);
