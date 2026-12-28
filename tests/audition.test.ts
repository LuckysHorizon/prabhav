import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { audition, type Pair } from "../lib/audition.ts";
import { Meter } from "../lib/sarvam.ts";
import { recorded } from "../lib/voice.ts";
import { measure } from "../lib/listen.ts";

test("the recorded pair is playable mono PCM with matched active levels and accurate timing", () => {
  const pair: Pair = JSON.parse(readFileSync("public/audition/pair.json", "utf8"));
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
