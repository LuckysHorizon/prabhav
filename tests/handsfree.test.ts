import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { human, isEcho, turns, voicing } from "../app/saathi/turns.ts";
import { named, quick, saathiInput, settle, type Deed } from "../lib/saathi.ts";
import { languageCodes, languages } from "../lib/types.ts";
import { listed, spoken } from "../lib/shelf.ts";

const hz = 48000, tick = 2048 / hz;
/** Feeds loudness for some seconds and gives back what happened. */
const feed = (t: ReturnType<typeof turns>, seconds: number, loud: number, voiced: boolean, guarded = false) => {
  const news: string[] = [];
  for (let s = 0; s < seconds; s += tick) { const n = t.push(loud, voiced, tick, guarded); if (n) news.push(n); }
  return news;
};

test("a voice repeats itself, noise doesn't", () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  for (const pitch of [70, 95, 140, 210, 300]) {
    const voice = Float32Array.from({ length: 2048 }, (_, i) => [1, 2, 3, 4].reduce((sum, h) => sum + Math.sin((2 * Math.PI * pitch * h * i) / hz) / h, 0) * 0.1 + random() * 0.03);
    assert.ok(voicing(voice, hz) > human, `${pitch} Hz`);
  }
  assert.ok(voicing(Float32Array.from({ length: 2048 }, () => random() * 0.3), hz) < human);
  assert.equal(voicing(new Float32Array(2048), hz), 0);
});

test("silence, a fan and a bump never start a turn, so nothing is sent", () => {
  const t = turns();
  assert.deepEqual(feed(t, 60, 0.004, false), []);
  assert.deepEqual(feed(t, 60, 0.03, false), []);
  assert.deepEqual(feed(t, 0.12, 0.4, true), []);
  assert.deepEqual(feed(t, 5, 0.004, false), []);
});

test("a sentence with a pause to think is one turn", () => {
  const t = turns();
  feed(t, 2, 0.004, false);
  assert.deepEqual(feed(t, 1, 0.1, true), ["start"]);
  assert.deepEqual(feed(t, 1.2, 0.004, false), []);
  assert.deepEqual(feed(t, 1, 0.1, true), []);
  assert.deepEqual(feed(t, 1.7, 0.004, false), ["end"]);
});

test("one turn never runs past 20 seconds", () => {
  const t = turns();
  feed(t, 1, 0.004, false);
  assert.deepEqual(feed(t, 20.2, 0.1, true).slice(0, 2), ["start", "end"]);
});

test("Saathi's own voice doesn't cut her off, a person does", () => {
  const t = turns();
  assert.deepEqual(feed(t, 6, 0.02, true, true), []);
  assert.deepEqual(feed(t, 1, 0.15, true, true), ["start"]);
});

test("a word as short as stop is heard, also while Saathi talks", () => {
  for (const guarded of [false, true]) {
    const t = turns();
    feed(t, 2, 0.005, true, guarded);
    const word = [[0.1, 0.05, false], [0.13, 0.13, true], [0.09, 0.1, false], [0.17, 0.13, true]] as const;
    const news = word.flatMap(([seconds, loud, voiced]) => feed(t, seconds, loud, voiced, guarded));
    assert.deepEqual([...news, ...feed(t, 1.8, 0.004, false)], ["start", "end"], `guarded ${guarded}`);
  }
});

test("the phone hearing itself is told apart from a person", () => {
  const playing = "आपका वीडियो तैयार है। अब चला रही हूँ।";
  assert.ok(isEcho("वीडियो तैयार है अब चला", playing));
  assert.ok(!isEcho("लाइन दो छोटी कीजिए", playing));
  assert.ok(!isEcho("वीडियो", playing));
});

const input = { seconds: 20, at: 7, lines: [{ at: 1, text: "वह हँसता है।" }], videos: ["Wedding", "24 दिसंबर"] };
const said = (deed: Deed, line = 0, more = {}) => settle({ deed, line, at: -1, text: "", english: "", language: "" }, { ...input, ...more }, "hi-IN", "जो कहा गया");

test("yes counts only after a question, and only when it is the whole answer", () => {
  assert.equal(quick("हाँ।", true), "yes");
  assert.equal(quick("Yes.", true), "yes");
  assert.equal(quick("அவை இல்லை", true), null);
  assert.equal(quick("हाँ", false), null);
  assert.equal(quick("no", true), "no");
  assert.equal(quick("yes but not that one", true), null);
  assert.equal(quick("Stop!", false), "stop");
  assert.equal(said("yes").deed, "unclear");
  assert.equal(said("yes", 0, { asked: true }).deed, "yes");
});

test("a video that isn't in the list is never opened", () => {
  assert.deepEqual([said("open", 2).deed, said("open", 2).line], ["open", 1]);
  for (const line of [0, 3, -2]) assert.equal(said("open", line).line, -1);
});

test("something said nearby is left alone only when nobody tapped", () => {
  assert.equal(said("ignore", 0, { open: true }).deed, "ignore");
  assert.equal(said("ignore").deed, "unclear");
});

test("only the last six turns and 30 videos are ever sent", () => {
  const base = { language: "hi-IN", typed: "a", seconds: 0, at: 0, lines: [] };
  assert.ok(saathiInput.safeParse(base).success);
  assert.ok(!saathiInput.safeParse({ ...base, past: Array(7).fill({ they: "a", saathi: "b" }) }).success);
  assert.ok(!saathiInput.safeParse({ ...base, videos: Array(31).fill("a") }).success);
});

test("videos are listed newest first, and camera names are said as a day", () => {
  assert.deepEqual(listed([{ name: "a.mp4", at: 1 }, { name: "b.mp4", at: 9 }]).map((v) => v.name), ["b.mp4", "a.mp4"]);
  const at = new Date(2026, 11, 24, 18, 30).getTime();
  assert.equal(spoken({ name: "wedding_dance.mp4", at }, "en-IN"), "wedding dance");
  for (const name of ["VID_20261224_183015.mp4", "IMG-20261224-WA0003.mp4", "20261224_183015.mp4", "PXL_20261224.mp4"]) assert.match(spoken({ name, at }, "en-IN"), /24 December/);
  assert.match(spoken({ name: "VID_1.mp4", at }, "hi-IN"), /24 दिसंबर/);
});

test("every word the spoken walkthrough teaches is one that Saathi knows, in all 11 languages", () => {
  const phrases = JSON.parse(readFileSync("app/saathi/phrases.json", "utf8")) as Record<string, Record<string, string>>;
  for (const code of languageCodes) {
    const taught = (id: string) => [...phrases[code][id].matchAll(/: ([^.।]+)[.।]/g)].map((m) => m[1]);
    assert.deepEqual(taught("tour1").map((w) => quick(w, false, true)), ["next", "skip"], `${code} ${taught("tour1")}`);
    assert.deepEqual(taught("tour5").map((w) => quick(w, false)), ["stop"], `${code} ${taught("tour5")}`);
  }
});

test("a language is known by its name, in English or its own script", () => {
  for (const code of languageCodes) { assert.equal(named(`${languages[code].name}.`), code); assert.equal(named(languages[code].own), code); }
  assert.equal(named("Telugu or Hindi"), null);
  assert.equal(named("hello"), null);
});

test("next and skip mean something only during the walkthrough", () => {
  assert.equal(quick("next", false), null);
  assert.equal(said("next").deed, "unclear");
  assert.equal(said("next", 0, { touring: true }).deed, "next");
});
