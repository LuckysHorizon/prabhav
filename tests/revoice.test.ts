import assert from "node:assert/strict";
import { test } from "node:test";
import { byPitch, pitchOf } from "../lib/pitch.ts";
import { batches, fit, heardCodes, match, mostLetters, namesIn, place, shareOut, spread, stretch, timeWords, toLines, trim, voiceInput, type Word } from "../lib/revoice.ts";
import { languageCodes } from "../lib/types.ts";
import { readable, speakable } from "../lib/recast.ts";
import { voices } from "../lib/voices.ts";

const timed = (text: string, pause = 0): Word[] => text.split(" ").map((t, i) => ({ text: t, start: i * 0.4 + (i > 2 ? pause : 0), end: i * 0.4 + 0.35 + (i > 2 ? pause : 0) }));

test("every spoken language can also be heard, and has a man and a woman", () => {
  assert.equal(languageCodes.length, 11);
  assert.equal(heardCodes.length, 23);
  for (const code of languageCodes) {
    assert.ok((heardCodes as string[]).includes(code));
    assert.ok(voices[code].man.length > 2 && voices[code].woman.length > 2, code);
  }
});

test("words become sentences at full stops and at long pauses", () => {
  assert.deepEqual(toLines(timed("यह मेरी दुकान है। आप ज़रूर आइए।")).map((l) => l.text), ["यह मेरी दुकान है।", "आप ज़रूर आइए।"]);
  assert.equal(toLines(timed("one two three four five six", 1.2)).length, 2);
  assert.equal(toLines([]).length, 0);
  assert.ok(toLines(timed("word ".repeat(300).trim())).every((l) => l.text.length <= 300));
});

test("typed words are shared across the whole video in order", () => {
  const lines = spread("First line. A second, longer line here!\nLast", 12);
  assert.equal(lines.length, 3);
  assert.ok(lines.every((l, i) => l.to > l.from && l.to <= 12 && (i === 0 || l.from >= lines[i - 1].to)));
  assert.equal(spread("  ...  ", 5).length, 0);
});

test("recordings stay within what the voice accepts", () => {
  const groups = batches(Array.from({ length: 30 }, (_, i) => ({ text: "x".repeat(100 + i) })));
  assert.equal(groups.flat().length, 30);
  assert.ok(groups.every((g) => g.length && g.reduce((n, l) => n + l.text.length, 0) <= mostLetters));
  assert.ok(voiceInput.safeParse({ lines: [{ text: "x".repeat(300), emotion: "warm" }], language: "en-IN", speaker: "man", voice: "a" }).success);
  assert.ok(!voiceInput.safeParse({ lines: Array(3).fill({ text: "x".repeat(300), emotion: "warm" }), language: "en-IN", speaker: "man", voice: "a" }).success);
});

test("lines are found in a recording even when some words are misheard", () => {
  const heard = timed("we open at 4:30 every morn come and have some tea");
  const spans = match(["We open at four thirty every morning.", "Come and have some tea."], heard)!;
  assert.equal(spans[0].from, 0);
  assert.equal(spans[1].from, heard[6].start);
  assert.equal(spans[1].to, heard.at(-1)!.end);
  assert.equal(match(["Completely different words", "in every single way"], timed("xx zz qq jj kk")), null);
});

test("new lines keep their place, hurry when they must, and report what doesn't fit", () => {
  const slots = [{ from: 0, to: 2 }, { from: 2.5, to: 4 }, { from: 4.2, to: 6 }];
  const fine = place(slots, [1.5, 1.5, 1.5], 6);
  assert.ok(fine.every((p, i) => p.speed === 1 && p.from === slots[i].from && p.late === 0));
  const tight = place(slots, [3, 1.5, 1.5], 6);
  assert.ok(tight[0].speed > 1.2 && tight[0].late === 0 && tight[1].from === 2.5);
  const over = place(slots, [6, 1.5, 1.5], 6);
  assert.ok(over[0].speed === 1.35 && over[0].late > 1 && over[1].from > over[0].to);
});

test("quiet edges go, and long pauses shrink only in lines that must hurry", () => {
  const hz = 24000;
  // Quiet, speech, a pause, speech, quiet: 0.5 + 1 + 0.6 + 1 + 0.5 seconds.
  const line = Float32Array.from({ length: hz * 3.6 }, (_, i) => { const t = i / hz; return (t > 0.5 && t < 1.5) || (t > 2.1 && t < 3.1) ? Math.sin(i / 20) * 0.4 : 0; });
  assert.ok(Math.abs(trim(line, hz).length / hz - 2.7) < 0.03);
  assert.ok(Math.abs(trim(line, hz, true).length / hz - 2.23) < 0.05);
  assert.equal(trim(new Float32Array(100), hz).length, 100);
  const roomy = fit([{ from: 0, to: 3 }], [{ sound: line, hz }], 5), tight = fit([{ from: 0.5, to: 2.5 }], [{ sound: line, hz }], 2.7);
  assert.ok(Math.abs(roomy.sounds[0].length / hz - 2.7) < 0.03 && roomy.placed[0].speed === 1);
  assert.ok(tight.sounds[0].length / hz < 2.3 && tight.placed[0].late === 0 && tight.placed[0].speed < 1.13);
});

test("faster speech is shorter but keeps its pitch", () => {
  const hz = 24000, sound = Float32Array.from({ length: hz * 2 }, (_, i) => Math.sin((2 * Math.PI * 200 * i) / hz) * 0.5);
  for (const speed of [0.9, 1.15, 1.35]) {
    const out = stretch(sound, speed, hz);
    assert.ok(Math.abs(out.length / (sound.length / speed) - 1) < 0.03, `length at ${speed}`);
    let crossings = 0;
    for (let i = 1; i < out.length; i++) if (out[i - 1] < 0 && out[i] >= 0) crossings++;
    assert.ok(Math.abs(crossings / (out.length / hz) - 200) < 5, `pitch at ${speed}`);
    assert.ok(out.every((v) => Math.abs(v) < 0.6), "no clicks");
  }
});

test("a line must be in the letters of its own language", () => {
  assert.ok(readable("आज 5 रुपये", "mr-IN") && readable("Only 5 rupees", "en-IN"));
  assert.ok(readable("సర్వమ్ AI హ్యాకథాన్", "te-IN") && speakable("ఈ frontier మోడల్స్", "te-IN") && !speakable("this is all English", "te-IN"));
  assert.ok(!readable("आज only", "hi-IN") && !readable("আজ", "hi-IN") && !readable("<shout>hi", "en-IN") && !readable("...", "en-IN"));
});

test("captions follow the words that were heard, even when their number differs", () => {
  const heard = [{ text: "సర్వం", start: 1, end: 1.4 }, { text: "ఏఐ", start: 1.6, end: 2 }, { text: "బిల్డ్చేస్తున్నా", start: 3, end: 4 }];
  assert.deepEqual(timeWords("సర్వం AI బిల్డ్చేస్తున్నా", heard, 0.9, 4.1).map((w) => w.start), [1, 1.6, 3]);
  const split = timeWords("సర్వం AI బిల్డ్ చేస్తున్నా", heard, 0.9, 4.1);
  assert.ok(split.length === 4 && split.every((w, i) => w.end > w.start && (!i || w.start >= split[i - 1].start)) && split[2].start > 2 && split[3].end <= 4.01, JSON.stringify(split));
  assert.equal(timeWords("one two", [], 0, 2).length, 2);
});

test("names to listen for are tidied", () => {
  assert.deepEqual(namesIn(encodeURIComponent("Sarvam, ప్రభవ్, sarvam ,a,Sarvam")), ["Sarvam", "ప్రభవ్", "sarvam"]);
  assert.deepEqual(namesIn("%E0%A4%A"), []);
});

test("two people are told apart word by word, and never share a line", () => {
  const words = timed("hello how are you I am fine thanks"), turn = (speaker_id: string, from: number, to: number) => ({ speaker_id, start_time_seconds: from, end_time_seconds: to });
  const half = words[4].start - 0.01, end = words.at(-1)!.end;
  const both = shareOut(words, [turn("7", 0, half), turn("3", half, end)])!;
  assert.deepEqual(both.map((w) => w.who), [0, 0, 0, 0, 1, 1, 1, 1]);
  assert.deepEqual(toLines(both).map((l) => [l.text, l.who]), [["hello how are you", 0], ["I am fine thanks", 1]]);
  assert.equal(shareOut(words, [turn("7", 0, end)]), null);
  assert.equal(shareOut(words, [turn("7", 0, end - 0.3), turn("3", end - 0.3, end)]), null);
  assert.equal("who" in toLines(words)[0], false);
});

test("a low and a high voice are told apart by pitch, and two alike are not", () => {
  const hz = 16000, voice = (seconds: number, tone: number) => Array.from({ length: hz * seconds }, (_, i) => { const t = (i / hz) * tone; return Math.round(9000 * (Math.sin(2 * Math.PI * t) + 0.6 * Math.sin(4 * Math.PI * t) + 0.4 * Math.sin(6 * Math.PI * t)) / 2); });
  const sound = (...tones: number[]) => Buffer.from(Int16Array.from(tones.flatMap((t) => voice(1, t))).buffer), lines = [0, 1, 2, 3].map((from) => ({ text: "line", from, to: from + 1 }));
  assert.ok(Math.abs(pitchOf(sound(110), hz, 0, 1)! - 12) < 0.5);
  assert.ok(Math.abs(pitchOf(sound(220), hz, 0, 1)! - 24) < 0.5);
  assert.deepEqual(byPitch(sound(118, 210, 122, 205), hz, lines)?.sort((a, b) => a.start_time_seconds - b.start_time_seconds).map((t) => t.speaker_id), ["low", "high", "low", "high"]);
  assert.equal(byPitch(sound(118, 130, 122, 126), hz, lines), null);
  assert.equal(byPitch(Buffer.alloc(hz * 8), hz, lines), null);
});
