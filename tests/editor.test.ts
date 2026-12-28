import assert from "node:assert/strict";
import { test } from "node:test";
import * as e from "../lib/editor.ts";

const clip = (id: string, from: number, to: number, more: Partial<e.Clip> = {}): e.Clip => ({ ...e.newClip("m", 10, false), id, from, to, ...more });
const text = (id: string, start: number, length: number, words: e.Text["words"] = []): e.Text => ({ id, text: words.map((w) => w.text).join(" ") || id, role: "title", language: "en-IN", start, length, words, place: e.still, keys: [] });
const sound = (id: string, role: "voice" | "music", start: number, to: number): e.Sound => ({ id, media: "v", role, start, from: 0, to, volume: 1, speed: 1, ai: false, before: 0, after: 0 });
const base = (): e.Project => ({ ...e.empty(), clips: [clip("a", 0, 4), clip("b", 0, 4), clip("c", 2, 4)], texts: [text("t", 5, 1)], sounds: [sound("v", "voice", 6, 1), sound("m", "music", 0, 10)] });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

test("clips touch, and everything on top follows the clip it belongs to", () => {
  const p = base();
  near(e.mainLength(p), 10);
  const moved = e.reorder(p, "b", 0);
  assert.deepEqual(moved.clips.map((c) => c.id), ["b", "a", "c"]);
  near(moved.texts[0].start, 1); near(moved.sounds[0].start, 2); near(moved.sounds[1].start, 0);
  const fast = e.change(p, "a", { speed: 2 });
  near(fast.texts[0].start, 3); near(e.duration(fast), 8);
  const added = e.insert(p, clip("n", 0, 3), 1);
  near(added.texts[0].start, 8);
});

test("cutting time out closes the gap for all but music", () => {
  const p = e.cutOut(base(), 1, 3);
  near(e.mainLength(p), 8);
  assert.equal(p.clips.length, 4);
  near(p.clips[0].to, 1); near(p.clips[1].from, 3);
  near(p.texts[0].start, 3); near(p.sounds.find((s) => s.id === "m")!.start, 0);
  assert.equal(new Set(p.clips.map((c) => c.id)).size, 4);
  const across = e.cutOut(base(), 3, 5.5);
  near(e.mainLength(across), 7.5); near(across.texts[0].start, 3); near(across.texts[0].length, 0.5);
  const many = e.cutMany(base(), [{ from: 0, to: 1 }, { from: 8, to: 9 }]);
  near(e.mainLength(many), 8);
});

test("captions keep their words in time through a cut", () => {
  const p = { ...base(), texts: [text("t", 1, 3, [{ text: "one", start: 0, end: 0.9 }, { text: "um", start: 1, end: 1.4 }, { text: "two", start: 2, end: 3 }])] };
  const [t] = e.cutOut(p, 1.95, 2.95).texts;
  assert.equal(t.text, "one two");
  near(t.length, 2); near(t.words[1].start, 1); near(t.words[1].end, 2);
});

test("splitting changes nothing you can see, and never makes a sliver", () => {
  const p = e.split(base(), 1.5);
  assert.equal(p.clips.length, 4);
  near(e.duration(p), 10); near(p.clips[1].from, 1.5);
  assert.equal(e.split(base(), 4.02).clips.length, 3);
  assert.equal(e.split(base(), 5.5, "t").texts.length, 2);
  assert.equal(e.split(base(), 6.5, "v").sounds.length, 3);
});

test("trimming stays inside the file and pulls the rest along", () => {
  const p = e.trim(base(), "a", "end", 3);
  near(e.mainLength(p), 9); near(p.texts[0].start, 4);
  near(e.trim(base(), "a", "end", 99, 5).clips[0].to, 5);
  near(e.trim(base(), "a", "start", 1).clips[0].from, 1);
  near(e.trim(base(), "a", "start", 9).clips[0].from, 3.9);
  const t = e.trim(base(), "t", "start", 5.5).texts[0];
  near(t.start, 5.5); near(t.length, 0.5);
});

test("removing a clip takes its text with it, and removing text leaves the rest", () => {
  const p = e.remove(base(), "b");
  assert.equal(p.texts.length, 0); near(e.mainLength(p), 6);
  assert.equal(e.remove(base(), "t").clips.length, 3);
  assert.equal(e.remove(base(), "nothing").clips.length, 3);
});

test("keyframes move smoothly, and a change later on becomes a keyframe", () => {
  let c = clip("a", 0, 4);
  c = e.put(c, { x: 0 }, 0, true);
  c = e.put(c, { x: 1, scale: 2 }, 2);
  assert.equal(c.keys.length, 2);
  near(e.placeAt(c, 1).x, 0.5); near(e.placeAt(c, 1).scale, 1.5); near(e.placeAt(c, 9).x, 1);
  assert.equal(e.put(c, { fade: 5 }, 2).keys[1].fade, 1);
  const p = e.split({ ...e.empty(), clips: [c] }, 1);
  near(e.placeAt(p.clips[0], 0.99).x, 0.5); near(e.placeAt(p.clips[1], 0).x, 0.5); near(e.placeAt(p.clips[1], 1).x, 1);
});

test("heard words follow cuts, order and speed", () => {
  const heard = { m: [{ text: "hello", start: 1, end: 1.5 }, { text: "there", start: 3, end: 3.5 }] };
  const p = { ...e.empty(), clips: [clip("b", 2, 4), clip("a", 0, 2, { speed: 2 })] };
  const words = e.heardOn(p, heard);
  assert.deepEqual(words.map((w) => w.text), ["there", "hello"]);
  near(words[0].start, 1); near(words[1].start, 2.5); near(words[1].end, 2.75);
});

test("footage where nobody speaks isn't a pause", () => {
  const p = { ...e.empty(), clips: [clip("a", 0, 6), clip("b", 0, 5, { media: "quiet" })] };
  const next = e.tighten(p, { m: [{ text: "Hi.", start: 0.1, end: 0.6 }, { text: "Bye.", start: 4, end: 4.5 }], quiet: [] });
  near(e.lengthOf(next.clips.at(-1)!), 5);
  assert.equal(next.clips.at(-1)!.id, "b");
  assert.ok(e.mainLength(next) < 7);
  // No sliver of the old clip is left before the footage.
  assert.ok(next.clips.every((c) => e.lengthOf(c) > 0.4));
});

test("pauses leave a breath, and captions end where the voice does", () => {
  const words = [{ text: "One", start: 1, end: 1.3 }, { text: "two.", start: 1.35, end: 1.6 }, { text: "Three", start: 3, end: 3.4 }];
  const gaps = e.pauses(words, 6);
  assert.equal(gaps.length, 3);
  near(gaps[0].to, 0.88); near(gaps[1].from, 1.72); near(gaps[1].to, 2.88); near(gaps[2].to, 6);
  assert.equal(e.pauses(words.slice(0, 2).map((w) => ({ ...w, start: w.start - 1, end: w.end - 1 })), 0.7).length, 0);
  const rows = e.captionsFrom(words, "en-IN");
  assert.deepEqual(rows.map((r) => r.text), ["One two.", "Three"]);
  near(rows[0].length, 1.1);
  assert.equal(e.setCaptions(base(), rows).texts.length, 3);
});

test("the letters most words use decide the language of a line", () => {
  assert.equal(e.scriptOf("సర్వం AI హ్యాకథాన్ బిల్డ్ చేస్తున్నా", "en-IN"), "te-IN");
  assert.equal(e.scriptOf("Building with AI", "en-IN"), "en-IN");
  assert.equal(e.scriptOf("आज 5 रुपये", "mr-IN"), "mr-IN");
});

test("no flash of picture is left where a cut meets a pause", () => {
  const clip = (from: number, to: number) => ({ ...e.newClip("m", 60, false), from, to });
  const base: e.Project = { name: "x", shape: "tall", look: "plain", clips: [clip(0, 2.1), clip(2.6, 3), clip(3.4, 6)], layers: [], texts: [], sounds: [] };
  const next = e.tighten(base, { m: [{ text: "one", start: 0.1, end: 2 }, { text: "um", start: 3, end: 3.4 }, { text: "two", start: 3.9, end: 5.9 }] });
  const lengths = next.clips.map(e.lengthOf);
  assert.ok(lengths.every((l) => l > 0.3), String(lengths));
});

test("long sentences are shared evenly between captions", () => {
  const words = "one two three four five six seven".split(" ").map((text, i) => ({ text, start: i * 0.3, end: i * 0.3 + 0.28 }));
  const rows = e.captionsFrom(words, "en-IN", 26).map((t) => t.text);
  assert.equal(rows.join(" "), "one two three four five six seven");
  assert.ok(rows.length === 2 && rows.every((r) => r.split(" ").length > 1 && r.length <= 26), rows.join("|"));
});

test("captions follow their lettering, and other text the look", () => {
  const p = { ...e.empty(), look: "poster" as const };
  assert.deepEqual(e.styleFor(p, { role: "caption" }), { letters: "highlight" });
  assert.deepEqual(e.styleFor(p, { role: "title" }), { look: "poster" });
  assert.deepEqual(e.styleFor(p, { role: "title", look: "board" }), { letters: "board" });
  assert.deepEqual(e.styleFor({ ...p, letters: undefined }, { role: "caption" }), { look: "poster" });
});

test("captions leave out uh and um, and keep real words", () => {
  const said = ["uh", "so,", "Um,", "human", "అహ్", "hum"].map((text, i) => ({ text, start: i, end: i + 0.5 }));
  assert.deepEqual(e.readable(said).map((w) => w.text), ["so,", "human", "hum"]);
});

test("each language keeps its own voice, captions and edits, and the original comes back", () => {
  const clip = { ...e.newClip("m", 10, false), id: "c1" }, base: e.Project = { ...e.empty(), clips: [clip] };
  const sound = (id: string, said: string): e.Sound => ({ id, media: id, role: "voice", start: 0, from: 0, to: 2, volume: 1, speed: 1, ai: true, said, before: 0.15, after: 0.2 });
  const caption = (id: string, text: string): e.Text => ({ id, text, language: "te-IN", role: "caption", start: 0, length: 2, words: [], place: e.still, keys: [] });
  const spoken = { ...base, texts: [caption("t0", "hello")] };
  const te: e.Project = { ...e.keepVersion(spoken), tongue: "te-IN", sounds: [sound("s1", "నమస్తే")], texts: [caption("t1", "నమస్తే")] };
  const hi: e.Project = { ...e.keepVersion(te), tongue: "hi-IN", sounds: [sound("s2", "नमस्ते")], texts: [caption("t2", "नमस्ते")] };
  const own = e.showVersion(hi, "own");
  assert.deepEqual([own.sounds.length, own.texts.map((t) => t.text)], [0, ["hello"]]);
  const edited = e.showVersion({ ...hi, texts: [caption("t2", "नमस्कार")] }, "te-IN");
  assert.equal(edited.sounds[0].id, "s1");
  assert.equal(e.showVersion(edited, "hi-IN").texts[0].text, "नमस्कार");
  // After a new cut the other languages no longer fit, but the one being edited does.
  const cut = e.cutOut(edited, 4, 5);
  assert.ok(e.versionFits(cut, "te-IN") && !e.versionFits(cut, "hi-IN") && e.versionFits(edited, "hi-IN"));
  assert.equal(e.showVersion(base, "ta-IN"), base);
  assert.equal(e.tongueOf({ ...base, sounds: [sound("s1", "నమస్తే")] }), "te-IN");
});

test("a voice is copied from the parts with the most talking", () => {
  const talk = (from: number, many: number, gap: number) => Array.from({ length: many }, (_, i) => ({ text: "w", start: from + i * (0.4 + gap), end: from + i * (0.4 + gap) + 0.4 }));
  const parts = e.voiceParts([...talk(0, 8, 1.2), ...talk(30, 25, 0.05)]);
  assert.ok(parts[0].from >= 29.8 && parts[0].to - parts[0].from <= 13.3 && parts[0].to - parts[0].from >= 6);
  assert.deepEqual(e.voiceParts(talk(0, 5, 0.1)), []);
});

const line = (over: Partial<e.Sound> = {}): e.Sound => ({ ...sound("v1", "voice", 1, 2), media: "one", ai: true, said: "come home now", before: 0.1, after: 0.3, emotion: "warm",
  words: [{ text: "come", start: 0, end: 0.5 }, { text: "home", start: 0.6, end: 1.2 }, { text: "now", start: 1.3, end: 2 }], ...over });
const shownAs = (id: string, text: string, start: number, length: number): e.Text => ({ id, text, language: "en-IN", role: "caption", start, length, words: e.evenly(text, length), place: e.still, keys: [] });
const second: e.Take = { media: "two", from: 0, to: 3, speed: 1, said: "come home now", emotion: "whisper", delivery: "open", words: [{ text: "come", start: 0, end: 1 }, { text: "home", start: 1.1, end: 2 }, { text: "now", start: 2.2, end: 3 }] };

test("a new take replaces the line, keeps the old one and moves its captions", () => {
  const p = { ...e.empty(), clips: [clip("a", 0, 8)], sounds: [line(), { ...line(), id: "v2", start: 5 }], texts: [shownAs("t1", "come home", 1, 1.3), shownAs("t2", "now", 2.3, 0.7), shownAs("t3", "come home now", 5, 2)] };
  const next = e.putTake(p, "v1", second), s = next.sounds[0];
  assert.equal(s.media, "two"); assert.equal(s.emotion, "whisper"); assert.equal(s.start, 1);
  assert.deepEqual(e.takesOf(s).map((t) => t.media), ["one", "two"]); assert.equal(e.takeNow(s), 1);
  assert.equal(next.sounds[1], p.sounds[1]);
  assert.equal(next.texts.find((t) => t.id === "t2")!.start, 3.2);
  assert.equal(next.texts.find((t) => t.id === "t3"), p.texts[2]);
  const back = e.putTake(next, "v1", e.takesOf(s)[0]);
  assert.equal(back.sounds[0].media, "one"); assert.equal(back.sounds[0].emotion, "warm"); assert.equal(e.takesOf(back.sounds[0]).length, 2);
  assert.equal(back.texts.find((t) => t.id === "t2")!.start, 2.3);
});

test("a take with new words brings its captions, and going back brings the old ones", () => {
  const p = { ...e.empty(), clips: [clip("a", 0, 8)], sounds: [line()], texts: [shownAs("t1", "come home now", 1, 2)] };
  const next = e.putTake(p, "v1", { ...second, said: "please stay", words: e.evenly("please stay", 3), shown: [shownAs("n1", "please stay", 1, 3)] });
  assert.deepEqual(next.texts.map((t) => t.text), ["please stay"]);
  const back = e.putTake(next, "v1", e.takesOf(next.sounds[0])[0]);
  assert.deepEqual(back.texts.map((t) => t.text), ["come home now"]);
  const again = e.putTake(back, "v1", e.takesOf(back.sounds[0])[1]);
  assert.deepEqual(again.texts.map((t) => t.text), ["please stay"]);
});

test("the take in use is never dropped when there are many", () => {
  let p: e.Project = { ...e.empty(), clips: [clip("a", 0, 8)], sounds: [line()] };
  for (let i = 0; i < 12; i++) p = e.putTake(p, "v1", { ...second, media: `m${i}` });
  assert.equal(e.takesOf(p.sounds[0]).length, 8); assert.equal(e.takeNow(p.sounds[0]), 7);
});

test("a line that is cut starts its takes afresh", () => {
  const p = e.putTake({ ...e.empty(), clips: [clip("a", 0, 8)], sounds: [line()] }, "v1", second);
  for (const s of e.split(p, 2.5, "v1").sounds) assert.equal(e.takesOf(s).length, 1);
});

test("a longer take's caption stops where the next line's caption begins", () => {
  const p = { ...e.empty(), clips: [clip("a", 0, 8)], sounds: [line()], texts: [shownAs("t1", "come home now", 1, 2), shownAs("t2", "wait", 3.5, 1)] };
  const t = e.putTake(p, "v1", second).texts.find((x) => x.id === "t1")!;
  assert.equal(e.round(t.start + t.length), 3.5);
});

test("a track that is switched off is neither seen nor heard, and nothing moves", () => {
  const p = base(), muted = e.switchTrack(e.switchTrack(p, "clip"), "voice"), seen = e.shown(muted);
  assert.ok(seen.clips.every((c) => c.volume === 0));
  assert.deepEqual(seen.sounds.map((s) => s.id), ["m"]);
  near(e.mainLength(seen), e.mainLength(p));
  assert.equal(e.shown(e.switchTrack(p, "title")).texts.length, 0);
  assert.deepEqual(e.shown(e.switchTrack(e.switchTrack(muted, "clip"), "voice")), { ...p, off: {} });
  assert.equal(e.shown(p), p);
});

test("a duplicate follows the original, and what comes later makes room", () => {
  const p = base(), two = e.duplicate(p, "a");
  assert.deepEqual(two.project.clips.map((c) => c.id), ["a", two.id, "b", "c"]);
  near(two.project.texts[0].start, 9);
  const text = e.duplicate(p, "t");
  near(text.project.texts.find((t) => t.id === text.id)!.start, 6);
  assert.equal(e.duplicate(p, "nothing").project, p);
});

test("time is counted in frames, and every cut is a place to stop", () => {
  assert.equal(e.timecode(0), "00:00:00:00");
  assert.equal(e.timecode(61.5), "00:01:01:15");
  assert.equal(e.timecode(3 + 1 / 30), "00:00:03:01");
  assert.deepEqual(e.cutsOf(base()), [0, 4, 8, 10]);
});

test("captions keep phrases whole, end on a change of picture, and never overlap or flicker", () => {
  const say = (text: string, each = 0.32) => text.split(" ").map((t, i) => ({ text: t, start: i * each, end: i * each + each - 0.02 }));
  const hindi = e.captionsFrom(say("लेकिन मुझे इनके प्याज़ के पकौड़े और भी ज़्यादा पसंद हैं।"), "hi-IN", 26).map((t) => t.text);
  assert.ok(hindi.every((row) => !/^(के|भी|हैं)/.test(row) && !/(लेकिन|और)$/.test(row)), hindi.join(" | "));
  const rows = e.captionsFrom(say("we are going to the oldest tea stall at the end of our street today with all of you"), "en-IN", 26);
  assert.ok(rows.every((r) => r.text.length <= 26 && !/\b(the|to|at|of|our|with)$/.test(r.text)), rows.map((r) => r.text).join(" | "));
  rows.slice(1).forEach((r, i) => near(rows[i].start + rows[i].length, r.start));
  const [one] = e.captionsFrom([{ text: "Look", start: 0, end: 0.4 }, { text: "here.", start: 0.45, end: 1 }], "en-IN", 26, [1.2]);
  near(one.length, 1.2);
  assert.deepEqual(e.captionsFrom([], "en-IN"), []);
});

test("a caption that is only respelled keeps the time of every word", () => {
  const [t] = e.captionsFrom([{ text: "Sarvum", start: 0, end: 0.2 }, { text: "hears", start: 0.6, end: 1 }], "en-IN", 26), p = e.setCaptions(e.empty(), [t]);
  const words = (text: string) => e.change(p, t.id, { text }).texts[0].words;
  assert.deepEqual(words("Sarvam hears").map((w) => [w.text, w.start]), [["Sarvam", 0], ["hears", 0.6]]);
  assert.equal(words("Sarvam hears you").length, 3);
});

test("deleting an imported file takes it off every track, and leaves the rest in place", () => {
  const p: e.Project = { ...base(), clips: [clip("a", 0, 4), clip("b", 0, 4, { media: "other" }), clip("c", 2, 4)], layers: [{ ...clip("l", 0, 2), start: 1 }], texts: [text("t", 5, 1)] };
  const left = e.removeMedia(p, "m");
  assert.deepEqual(left.clips.map((c) => c.id), ["b"]);
  assert.equal(left.layers.length, 0);
  near(left.texts[0].start, 1);
  assert.deepEqual(left.bin, ["m"]);
  assert.equal(p.bin, undefined);
  assert.equal(e.removeMedia(p, "v").sounds.length, 0);
});

test("deleting the only video takes its captions and new voice, and keeps titles, music and recordings", () => {
  const p: e.Project = { ...base(), clips: [clip("a", 0, 4)], texts: [text("t", 0, 1), { ...text("cap", 1, 1), role: "caption" }], sounds: [{ ...sound("dub", "voice", 0, 2), ai: true, before: 0.1 }, sound("mine", "voice", 2, 1), sound("song", "music", 0, 4)], tongue: "hi-IN" };
  const left = e.removeMedia(p, "m");
  assert.deepEqual([left.clips.length, left.texts.map((t) => t.id), left.sounds.map((s) => s.id), left.tongue], [0, ["t"], ["mine", "song"], undefined]);
});
test("sound direction and backup status follow the selected recording", () => {
  const original = line({ sound: "laugh", backup: false });
  const p = e.putTake({ ...e.empty(), sounds: [original] }, original.id, { ...second, backup: true });
  assert.equal(p.sounds[0].backup, true);
  assert.equal(p.sounds[0].sound, undefined);
  const restored = e.putTake(p, original.id, e.takesOf(p.sounds[0])[0]).sounds[0];
  assert.equal(restored.sound, "laugh");
  assert.equal(restored.backup, false);
});
