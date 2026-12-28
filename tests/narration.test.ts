import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { narrations, voiceInput } from "../lib/revoice.ts";
import { rate, samples } from "../lib/voice.ts";

test("narration accepts only named readings and preserves the factual cue", () => {
  const input = { language:"hi-IN", speaker:"woman", voice:"test", lines:[{text:"दीदी मेज़ पर दो कप रखती हैं।",emotion:"warm"}] };
  for (const narration of narrations) assert.deepEqual(voiceInput.parse({...input,narration}).lines.map(l=>l.text),input.lines.map(l=>l.text));
  assert.equal(voiceInput.safeParse({...input,narration:"invent"}).success,false);
});

test("three distinct readings leave space for identical dialogue", () => {
  const holds = JSON.parse(readFileSync("public/narration/holds.json","utf8"));
  const seen = new Set<string>();
  let dialogue: Buffer | undefined;
  for (const style of narrations) {
    const pcm = samples(readFileSync("public/narration/"+style+".wav"));
    const start = Math.round((1+holds[style])*rate)*2;
    const tail = pcm.subarray(start+rate/5);
    assert.ok(tail.length > rate && tail.some(Boolean));
    if (dialogue) assert.ok(dialogue.subarray(-rate).equals(tail.subarray(-rate)));
    dialogue = tail;
    assert.ok(pcm.subarray(0,rate).some(Boolean));
    seen.add(pcm.subarray(0,rate).toString("base64"));
    assert.ok(!pcm.subarray(start-rate/5,start-rate/50).some(Boolean));
  }
  assert.equal(seen.size,3);
});
