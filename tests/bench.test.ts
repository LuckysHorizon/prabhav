import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { apart, reads, score, type Take } from "../lib/bench.ts";
import { toSrt } from "../lib/captions.ts";

const takes: Take[] = JSON.parse(readFileSync("evals/captions.json", "utf8"));

test("words are compared fairly", () => {
  assert.deepEqual(apart(["a", "b", "c"], ["a", "x", "c"]), { off: 1, wrong: new Set([1]) });
  assert.deepEqual(apart(["a", "b"], ["a", "b", "c"]), { off: 1, wrong: new Set([2]) });
  assert.equal(apart(["a", "b"], ["b"]).off, 1);
});

test("captions in all 11 languages stay readable, and keep the timing Saaras gave them", () => {
  const all = score(takes), r = reads(takes);
  assert.equal(all.each.length, 11);
  assert.ok(all.right > 95 && all.inFrame / all.starts.length > 0.95);
  assert.ok(r.whole >= 98 && r.time === 100 && r.speed === 100, JSON.stringify(r));
  assert.deepEqual([r.flicker, r.overlap], [0, 0]);
});

test("a subtitle file has the times other editors expect", () => {
  assert.equal(toSrt([{ from: 0, to: 1.5, text: "One" }, { from: 3661.25, to: 3662, text: "Two  words" }]), "1\n00:00:00,000 --> 00:00:01,500\nOne\n\n2\n01:01:01,250 --> 01:01:02,000\nTwo words\n");
});
