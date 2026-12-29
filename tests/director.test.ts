import assert from "node:assert/strict";
import { test } from "node:test";
import { played } from "../lib/recast.ts";
import { voiceInput } from "../lib/revoice.ts";
import { Meter } from "../lib/sarvam.ts";
import { assemble, good, perform, pick, script, wav, whisperPlan } from "../lib/voice.ts";

const quiet = Buffer.alloc(48000);
const audible = Buffer.from(quiet);
for (let i = 0; i < 24000; i++) audible.writeInt16LE(Math.round(800 * Math.sin(i / 17)), i * 2);
const beats = played([{ text: "रुको। सुनो।", emotion: "whisper", sound: "sigh" }, { text: "चलो।", emotion: "warm" }]);

test("silence cannot win a whisper audition or a duration comparison", () => {
  assert.equal(good(quiet, 12, "whisper"), false);
  assert.equal(pick([quiet.subarray(0, 6000), audible], "whisper"), audible);
  assert.equal(pick([audible, quiet], "acted"), audible);
});

test("a quiet whisper with a loud transient keeps peak headroom", () => {
  const input = Buffer.from(audible);
  input.writeInt16LE(30000, 12000);
  const { sound } = assemble([{ sound: input, beats: [beats[0]] }], "open");
  assert.equal(sound.readInt16LE(12000), 32000);
});

test("sound direction is optional, validated and separate from the words", () => {
  const request = (sound: string) => voiceInput.safeParse({ speaker: "woman", voice: "test", language: "en-IN", lines: [{ text: "Hello", emotion: "sad", sound }] });
  assert.equal(request("other").success, false);
  const parsed = request("none");
  assert.ok(parsed.success);
  assert.equal(script(played(parsed.data.lines)), "<sad>Hello");
  assert.equal(script(played([{ text: "Hi", emotion: "warm", sound: "laugh" }])), "<happy>[LAUGH] Hi");
});

test("whisper planning limits extra calls and keeps every word", () => {
  const text = "One. Two. Three. Four. Five. Six.";
  const { expanded } = whisperPlan(played([{ text, emotion: "whisper" }]), "en-IN");
  assert.equal(expanded.length, 4);
  assert.equal(expanded.map(b => b.acted).join(" "), text);
});

// This file runs in an isolated test process. Never use a network store.
process.env.SARVAM_API_KEY = "test";
process.env.SARVAM_TTS_MODEL = "primary";
process.env.SARVAM_TTS_BACKUP_MODEL = "backup";
delete process.env.VERCEL;
delete process.env.KV_REST_API_URL;
delete process.env.UPSTASH_REDIS_REST_URL;
const line = { beats, delivery: "open", speaker: "woman", language: "hi-IN" } as const;
const response = (pcm: Buffer) => Response.json({ audios: [wav(pcm).toString("base64")] });

test("a split Hindi whisper gives the editor two original starts and only one sigh", async t => {
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (_: unknown, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)).text);
    return response(audible);
  });
  const result = await perform(line, "test", new Meter(), true);
  assert.equal(result.usedBackup, false);
  assert.deepEqual(calls.sort(), ["<whisper>[SIGH] रुको।", "<whisper>सुनो।", "<happy>चलो।"].sort());
  assert.deepEqual(result.times, [0, 2.56]);
});

test("two silent attempts switch to an audible plain reading", async t => {
  const models: string[] = [];
  t.mock.method(globalThis, "fetch", async (_: unknown, init: RequestInit) => {
    const { model } = JSON.parse(String(init.body));
    models.push(model);
    return response(model === "backup" ? audible : quiet);
  });
  const result = await perform({ ...line, beats: [beats[1]] }, "test", new Meter());
  assert.equal(result.usedBackup, true);
  assert.deepEqual(models, ["primary", "primary", "backup"]);
});

test("a key that can no longer use the latest model still gets a voice", async t => {
  const models: string[] = [];
  t.mock.method(globalThis, "fetch", async (_: unknown, init: RequestInit) => {
    const { model } = JSON.parse(String(init.body));
    models.push(model);
    return model === "backup" ? response(audible) : new Response("{}", { status: 403 });
  });
  const result = await perform({ ...line, beats: [beats[1]] }, "test", new Meter());
  assert.equal(result.usedBackup, true);
  assert.deepEqual(models, ["primary", "backup"]);
});
