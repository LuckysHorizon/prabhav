import assert from "node:assert/strict";
import { test } from "node:test";
import * as e from "../lib/editor.ts";
import { coverTimes, fromShots, putBack, quietest, setHook, shorten, spell, tidyUp, timeline } from "../lib/first.ts";
import { grounded, pasted, postInput, tidy } from "../lib/post.ts";

const say = (text: string, from: number, each = 0.4) => text.split(" ").map((t, i) => ({ text: t, start: e.round(from + i * each), end: e.round(from + i * each + 0.35) }));
const talk = [...say("hello I run a small tea stall", 1), ...say("come and see it on Sunday", 9)];
const project = (...long: number[]) => ({ ...e.empty(), clips: long.map((s, i) => e.newClip(`m${i}`, s, false)) });

test("the quiet goes and every word stays", () => {
  const p = project(14), next = tidyUp(p, { m0: talk });
  assert.ok(e.mainLength(next) < 9, String(e.mainLength(next)));
  assert.equal(e.speech(next, { m0: talk }).length, talk.length);
});
test("putting the quiet back returns the captions to where they were said", () => {
  const p = project(14), full = p.clips, heard = { m0: talk };
  const cut = tidyUp(p, heard), on = e.setCaptions(cut, e.captionsFrom(e.speech(cut, heard), "en-IN"));
  const back = putBack({ ...on, clips: on.clips.map((c) => ({ ...c, grade: "warm" as const })) }, full);
  assert.equal(e.mainLength(back), 14);
  assert.equal(back.clips[0].grade, "warm");
  for (const t of back.texts) for (const w of t.words) {
    const said = talk.find((x) => x.text === w.text && Math.abs(x.start - (t.start + w.start)) < 0.06);
    assert.ok(said, `${w.text} at ${t.start + w.start}`);
  }
  const again = tidyUp(back, heard);
  assert.deepEqual(again.clips.map((c) => [c.from, c.to]), cut.clips.map((c) => [c.from, c.to]));
});
test("a clip where nobody talks is kept short, but never the only one", () => {
  assert.equal(e.mainLength(shorten(project(14), {})), 14);
  const two = shorten(project(14, 20), { m0: talk });
  assert.equal(e.lengthOf(two.clips[1]), quietest);
  assert.equal(two.clips[1].from, 8);
  assert.equal(e.lengthOf(shorten(project(14, 20), { m0: talk }, new Set(["m1"])).clips[1]), 20);
});
test("the words at the start are added once, changed in place, and taken off when empty", () => {
  const one = setHook(project(10), "Tea at dawn", "en-IN"), two = setHook(one.project, "తెల్లవారుజామున టీ", "te-IN", one.id);
  assert.equal(two.project.texts.length, 1);
  assert.equal(two.project.texts[0].language, "te-IN");
  assert.equal(setHook(two.project, " ", "te-IN", two.id).project.texts.length, 0);
});
test("words follow the voice and wait in its pauses", () => {
  const loud = [...Array(10).fill(1), ...Array(20).fill(0), ...Array(10).fill(1)], words = timeline("one two", 0, 4, loud, 0.1);
  assert.ok(words[0].end <= 1.2 && words[1].start >= 2.9, JSON.stringify(words));
  assert.equal(timeline("one two", 2, 4, [], 0.1)[0].start, 2);
});
test("a written Short becomes a project with its shots, voice and words in place", () => {
  const p = fromShots([{ part: 0, clip: 1, start: 0, end: 2, from: 5, speed: 1.5 }, { part: 1, clip: 0, start: 2, end: 5, from: 0, speed: 1 }], [{ id: "a", image: true }, { id: "b", image: false }], { id: "v", seconds: 4.5 },
    [{ text: "one two", emotion: "warm", screen: "Tea", start: 0, end: 2, words: say("one two", 0) }, { text: "three", emotion: "warm", screen: "", start: 2, end: 4.5, words: say("three", 2) }], { language: "en-IN", speaker: "man" });
  assert.equal(e.mainLength(p), 5);
  assert.deepEqual([p.clips[0].from, p.clips[0].to, p.clips[0].volume], [5, 8, 0]);
  assert.deepEqual(e.speech(p, {}).map((w) => [w.text, w.start]), [["one", 0], ["two", 0.4], ["three", 2]]);
  assert.equal(p.texts.length, 1);
});
test("cover moments are inside the video", () => {
  const all = coverTimes(project(10));
  assert.equal(all.length, 4);
  assert.ok(all.every((t) => t > 0.5 && t < 10));
  assert.equal(spell(75), "1 min 15 s");
});

const said = "టీ పది రూపాయలు. We open at 4:30 with 2 kettles and ₹1,500 a day";
test("a number nobody said never reaches a title", () => {
  assert.ok(grounded("Open at 4:30", said));
  assert.ok(grounded("₹1500 a day", said));
  assert.ok(grounded("౨ kettles", said));
  assert.ok(!grounded("Tea for ₹20", said));
  const made = tidy({ facts: [], about: "a tea stall.", hook: "“Tea at 4:30!”", titles: ["Tea for ₹20", "Two kettles", "Two kettles", "Open at 4:30."], text: "Come at 4:30! 50% off today. See you.", tags: ["#Tea Stall", "viral", "tea", "best100"] }, said);
  assert.deepEqual(made, { about: "a tea stall", hook: "Tea at 4:30", titles: ["Two kettles", "Open at 4:30"], text: "Come at 4:30. See you.", tags: ["TeaStall", "tea"] });
  assert.equal(pasted(made.text, made.tags), "Come at 4:30. See you.\n\n#TeaStall #tea");
});
test("the line about the video stays in English letters", () => {
  const about = (text: string) => tidy({ facts: [], about: text, hook: "", titles: [], text: "", tags: [] }, said).about;
  assert.equal(about("यादगिरी की चाय की दुकान"), "");
  assert.equal(about("a café in Guntur, open at 5"), "a café in Guntur, open at 5");
});
test("the post writer needs something to go on", () => {
  assert.ok(!postInput.safeParse({ words: "", told: "", language: "te-IN" }).success);
  assert.ok(postInput.safeParse({ words: "", told: "My shop", language: "te-IN" }).success);
});
