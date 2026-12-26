import assert from "node:assert/strict";
import { test } from "node:test";
import { arrange, describeInput, pauses, roomAt, slotsFor, shorten, sourceAt, toText, toVtt, usable } from "../lib/describe.ts";

const word = (start: number, end: number) => ({ text: "word", start, end });

test("pauses are found before, between and after the words, and short ones are left alone", () => {
  const found = pauses([word(3, 4), word(4.5, 6), word(9, 10)], 14);
  assert.deepEqual(found.map((p) => [p.from, p.to].map((n) => Number(n.toFixed(2)))), [[0, 2.85], [6.15, 8.85], [10.15, 14]]);
  assert.equal(roomAt([word(3, 4)], 3.5, 10), 0);
  assert.ok(Math.abs(roomAt([word(3, 4)], 1, 10) - 1.85) < 0.001);
});

test("a video nobody speaks in is described at steady moments", () => {
  const slots = slotsFor([], [], 40, false);
  assert.deepEqual(slots.map((s) => s.at), [0, 10, 20, 30]);
  assert.ok(slots.every((s) => s.aim <= 6 && s.aim < s.room));
});

test("when nobody stops talking, the picture waits at the ends of sentences", () => {
  const words = Array.from({ length: 60 }, (_, i) => word(i * 0.5, i * 0.5 + 0.45));
  const lines = Array.from({ length: 10 }, (_, i) => ({ text: "A sentence.", from: i * 3, to: i * 3 + 2.95 }));
  assert.equal(slotsFor(words, lines, 30, false).length, 0);
  const slots = slotsFor(words, lines, 30, true);
  assert.equal(slots[0].at, 0);
  assert.ok(slots.length >= 2 && slots.every((s) => s.room === 0));
  slots.slice(1).forEach((s, i) => { assert.ok(s.at - slots[i].at >= 7); assert.ok(lines.some((l) => Math.abs(l.to - s.at) < 0.11)); });
});

test("a description that fits its pause changes nothing", () => {
  const plan = arrange([{ at: 2, room: 5, long: 3 }], 10, true);
  assert.deepEqual(plan, { placed: [{ from: 2, to: 5, speed: 1, over: 0 }], holds: [], seconds: 10 });
});

test("the picture waits for a long description, and everything after it moves", () => {
  const plan = arrange([{ at: 0, room: 0, long: 4 }, { at: 6, room: 3, long: 2 }], 10, true);
  assert.equal(plan.holds.length, 1);
  assert.ok(Math.abs(plan.seconds - 14.15) < 0.001);
  assert.ok(Math.abs(plan.placed[1].from - 10.15) < 0.001);
  assert.equal(sourceAt(plan, 2), 0);
  assert.ok(Math.abs(sourceAt(plan, 5.15) - 1) < 0.001);
  // The original is shown in order, and none of it is lost.
  let last = 0;
  for (let t = 0; t < plan.seconds; t += 1 / 30) { const at = sourceAt(plan, t); assert.ok(at >= last - 1e-9 && at - last < 0.05); last = at; }
  assert.ok(last > 9.9);
});

test("without waiting, a long description says how far it runs over", () => {
  const plan = arrange([{ at: 1, room: 2, long: 5 }], 10, false);
  assert.equal(plan.seconds, 10);
  assert.equal(plan.holds.length, 0);
  assert.equal(plan.placed[0].speed, 1.3);
  assert.ok(plan.placed[0].over > 1.5);
});

test("descriptions never speak over each other", () => {
  for (const holds of [true, false]) {
    const { placed } = arrange([{ at: 0, room: 8, long: 4 }, { at: 1, room: 7, long: 3 }, { at: 1.2, room: 6.8, long: 3 }], 12, holds);
    placed.slice(1).forEach((p, i) => assert.ok(p.from >= placed[i].to));
  }
});

test("only lines for real moments, in the right letters, are kept once each", () => {
  const line = (slot: number, text: string) => ({ slot, text, english: "x" });
  const kept = usable([line(2, "दो"), line(1, "एक [आदमी]"), line(2, "फिर"), line(9, "नौ"), line(3, "తెలుగు మాట")], 3, "hi-IN");
  assert.deepEqual(kept.map((l) => [l.slot, l.text]), [[0, "एक आदमी"], [1, "दो"]]);
});

test("the files are plain, ordered and safe", () => {
  assert.equal(toVtt([{ from: 61.5, to: 63, text: "A <b> & c" }]), "WEBVTT\n\n00:01:01.500 --> 00:01:03.000\nA &lt;b&gt; &amp; c\n");
  const text = toText("Tea", "A stall.", [{ at: 5, text: "He pours tea." }], [{ text: "Hello.", from: 1, to: 2 }]);
  assert.ok(text.indexOf("0:01  Hello.") < text.indexOf("0:05  [On screen] He pours tea."));
});

test("pictures have to be small JPEGs", () => {
  const good = { language: "hi-IN", seconds: 10, sheets: ["data:image/jpeg;base64,AAAA"], times: [0], slots: [{ at: 0, room: 2, aim: 2 }], lines: [] };
  assert.ok(describeInput.safeParse(good).success);
  assert.ok(!describeInput.safeParse({ ...good, sheets: ["https://example.com/a.jpg"] }).success);
});

test("a line far over its length loses its last sentences, never its first", () => {
  const line = { text: "एक दुकान है। अंदर एक आदमी खड़ा है। ऊपर हरा बोर्ड है।", english: "A shop. A man inside. A green board above." };
  assert.deepEqual(shorten(line, 7), { text: "एक दुकान है। अंदर एक आदमी खड़ा है।", english: "A shop. A man inside." });
  assert.equal(shorten(line, 1).text, "एक दुकान है।");
  assert.deepEqual(shorten(line, 20), line);
});
