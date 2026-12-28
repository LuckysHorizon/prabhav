import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { audition, type Pair } from "../lib/audition.ts";
import { Meter } from "../lib/sarvam.ts";
import { recorded } from "../lib/voice.ts";
import { measure } from "../lib/listen.ts";

import { languageCodes } from "../lib/types.ts";
import { voices } from "../lib/voices.ts";
import { prompts } from "../lib/lab-lines.ts";
import catalog from "../public/audition/catalog.json" with { type: "json" };

for (const language of languageCodes) test(language + " has a matched, four-sentence beta comparison", () => {
  const pair: Pair = catalog[language];
  assert.equal(pair.speaker, voices[language].woman[0].id);
  assert.equal(pair.calls, 5);
  assert.ok(pair.rupees <= 0.7);
  assert.equal([...new Intl.Segmenter(language, {granularity:"sentence"}).segment(prompts[language])].length, 4);
  assert.deepEqual(pair.tracks.map(t => t.times.length), [1,4]);
  const levels = pair.tracks.map(t => {
    const pcm = recorded(readFileSync("public" + t.audio), 24000, 1, 30);
    assert.ok(pcm);
    assert.equal(pcm.length / 48000, t.seconds);
    const stats = measure(pcm);
    assert.ok(Math.abs(stats.voiced * 100 - t.voiced) < 3);
    return stats.level;
  });
  assert.ok(Math.abs(levels[0] - levels[1]) < 1, String(levels));
});

test("the lab refuses a missing or backup-only primary before spending", async () => {
  process.env.SARVAM_TTS_BACKUP_MODEL = "backup";
  for (const value of ["", "backup"]) {
    process.env.SARVAM_TTS_MODEL = value;
    await assert.rejects(audition(new Meter()), /setup/);
  }
});
