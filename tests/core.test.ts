import assert from "node:assert/strict";
import { test } from "node:test";

process.env.SESSION_SECRET = "test-only-secret-that-is-long-enough-to-pass";

const { check, similarity, split } = await import("../lib/writing.ts");
const { group, samples, wav } = await import("../lib/voice.ts");
const { isOurs, sign } = await import("../lib/sign.ts");
const { sameSite, readJson } = await import("../lib/http.ts");
const { voices } = await import("../lib/voices.ts");

const draft = (text: string) => ({ technique: "image" as const, text, meaning: "" });
const beat = (text: string, emotion: "cold" | "angry" = "cold") =>
  ({ text, emotion, sound: "none" as const, pace: "normal" as const });

test("broken drafts are caught", () => {
  assert.equal(check(draft("ఇరవై మంది... ఈ రోజు రష్ తక్కువే."), "te-IN"), null);
  assert.equal(check(draft("Iravai mandi vaccharu"), "te-IN"), "wrong script");
  assert.equal(check(draft("ఇరవై మంది వచ్చారు boss"), "te-IN"), "mixed script");
  assert.equal(check(draft("ఇరవై मंदि వచ్చారు"), "te-IN"), "mixed script");
  assert.equal(check(draft("<angry>ఇరవై మంది వచ్చారు"), "te-IN"), "markup");
  assert.equal(check(draft("ఆగు."), "te-IN"), "too short");
  assert.equal(check(draft("You came with men. I came with your time."), "en-IN"), null);
});

test("near copies are noticed", () => {
  assert.equal(similarity("మీ తమ్ముడిని కొట్టాను...", "మీ తమ్ముడిని కొట్టాను"), 1);
  assert.ok(similarity("ఇరవై మంది వచ్చారు", "ఈ సీసా మూత తెరవను") < 0.2);
});

test("splitting into beats never loses a word", () => {
  for (const line of [
    "ఇరవై మంది... ఇరవై నిమిషాలు... మీకు సమయం ఇస్తున్నాను.",
    "लड्डू टूटा नहीं है... बस आपका हाथ काँप गया।",
    "A. B. C. D. E. F.", "No ending", "Wait... what?! Go!", "...ఆగు. ఇక్కడే ఉండు.",
  ]) {
    const parts = split(line);
    assert.equal(parts.join("").replace(/\s/g, ""), line.replace(/\s/g, ""), line);
    assert.ok(parts.length <= 4);
  }
});

test("beats with the same delivery are spoken together", () => {
  assert.deepEqual(group([beat("a"), beat("b"), beat("c", "angry")]).map((g) => g.beats.length), [2, 1]);
});

test("sound survives being packed and unpacked", () => {
  const sound = Buffer.from([1, 2, 3, 4, 5, 6]);
  assert.deepEqual(samples(wav(sound)), sound);
  assert.throws(() => samples(Buffer.from("not a sound file at all")));
});

test("only takes written here can be played", () => {
  const take = sign({
    id: "1", language: "te-IN", speaker: "man", technique: "image",
    text: "ఆగు", meaning: "Stop", note: "", beats: [beat("ఆగు")],
  });
  assert.ok(isOurs(take));
  assert.ok(!isOurs({ ...take, beats: [beat("something else")] }));
  assert.ok(!isOurs({ ...take, language: "hi-IN" }));
  assert.ok(!isOurs({ ...take, signature: "" }));
});

test("requests from other sites are refused", () => {
  const from = (origin?: string) => new Request("http://prabhav.test/api", {
    method: "POST", headers: { host: "prabhav.test", ...(origin ? { origin } : {}) },
  });
  assert.ok(sameSite(from("https://prabhav.test")));
  assert.ok(!sameSite(from("https://evil.test")));
  assert.ok(!sameSite(from("null")));
  assert.ok(!sameSite(from()));
});

test("oversized and broken requests are dropped", async () => {
  const send = (body: string) => readJson(new Request("http://x.test", { method: "POST", body }), 50);
  assert.deepEqual(await send('{"a":1}'), { a: 1 });
  assert.equal(await send("x".repeat(100)), null);
  assert.equal(await send("{"), null);
});

test("every language has a voice for each speaker", () => {
  for (const by of Object.values(voices)) assert.ok(by.man.length && by.woman.length);
});
