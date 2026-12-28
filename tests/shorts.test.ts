import assert from "node:assert/strict";
import { test } from "node:test";
import { clockWords, strayQuarter } from "../lib/clock.ts";
import { beatTimes } from "../lib/listen.ts";
import { brief, shortInput, slotsOf, strayFather, tidy, tooThin } from "../lib/short.ts";
import { captions, cut, findCuts, fromCuts, fromLines, longest, moments, share, stretch, templates, wordsFor, type Footage } from "../lib/templates.ts";

const clip = (seconds: number, cuts: number[] = []): Footage =>
  ({ seconds, still: false, cuts, frames: Array.from({ length: Math.floor(seconds * 5) }, (_, i) => ({ at: i / 5, good: 0.8 })) });

test("every built-in template holds together", () => {
  for (const t of Object.values(templates)) {
    const total = t.slots.reduce((s, x) => s + x.seconds, 0);
    assert.ok(total >= 12 && total <= longest && t.slots.length <= 8);
    for (const s of t.slots) assert.ok(s.cuts[0] === 0 && s.cuts.every((c, i) => c < 1 && (!i || c > s.cuts[i - 1])));
  }
});

test("another video's cuts become parts long enough to speak over", () => {
  const slots = fromCuts([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], 15);
  assert.ok(slots.length >= 3 && slots.length <= 7);
  assert.ok(slots.every((s) => s.seconds >= 2));
  assert.ok(Math.abs(slots.reduce((s, x) => s + x.seconds, 0) - 15) < 0.01);
  // Every cut in the original is still a cut.
  assert.equal(slots.reduce((s, x) => s + x.cuts.length, 0), 15);
  assert.ok(fromCuts([], 20).length > 1, "one long shot still gets several lines");
  assert.ok(fromCuts([], 500).reduce((s, x) => s + x.seconds, 0) <= longest + 0.01);
});

test("a template typed by hand is understood", () => {
  const slots = fromLines("Hook: ask a question, 3 sec\n2. The fix (6 seconds)\n\n- Goodbye");
  assert.deepEqual(slots.map((s) => [s.role, s.seconds]), [["Hook", 3], ["The fix", 6], ["Goodbye", 4]]);
  assert.equal(slots[0].guide, "ask a question");
  assert.ok(fromLines(Array(30).fill("Part: x, 12 sec").join("\n")).reduce((s, x) => s + x.seconds, 0) <= longest + 0.1);
  assert.equal(fromLines("  \n ").length, 0);
});

test("the cut has no gaps, follows the voice and stays inside the clips", () => {
  const slots = templates.change.slots, times = [0, 3.1, 8.7, 13], end = 17.5;
  const clips = [clip(6, [3]), clip(2), { seconds: 0, still: true, cuts: [], frames: [] }];
  const picks = [[{ clip: 0, at: 1 }], [{ clip: 0, at: 4 }, { clip: 1, at: 1 }], [{ clip: 2, at: 0 }], [{ clip: 1, at: 0 }]];
  const shots = cut(slots, times, end, picks, clips);
  assert.equal(shots[0].start, 0);
  assert.equal(shots.at(-1)!.end, end);
  shots.forEach((s, i) => { if (i) assert.equal(s.start, shots[i - 1].end); });
  for (const t of times) assert.ok(shots.some((s) => s.start === t), "a part starts with its line");
  for (const s of shots.filter((s) => s.clip !== 2)) {
    const c = clips[s.clip];
    assert.ok(s.from >= 0 && s.from < c.seconds && s.speed >= 0.5 && s.speed <= 1);
    // At normal speed a shot never runs across a cut in the original.
    if (s.speed === 1) assert.ok(!c.cuts.some((x) => x > s.from + 0.01 && x < s.from + s.end - s.start - 0.01));
  }
});

test("a clip used twice shows a new moment", () => {
  const a = stretch(clip(20), 5, 3, []);
  const b = stretch(clip(20), 5, 3, [[a.from, a.from + 3]]);
  assert.ok(Math.abs(a.from - b.from) >= 2.9);
});

test("hard cuts are found, and movement is not mistaken for one", () => {
  const frame = (v: number) => new Uint8Array(100).fill(v);
  const still = [...Array(10).fill(20), ...Array(10).fill(120), ...Array(10).fill(60)].map((v, i) => frame(v + (i % 2)));
  assert.deepEqual(findCuts(still, 0.1), [1, 2]);
  assert.deepEqual(findCuts(Array.from({ length: 30 }, (_, i) => frame((i * 20) % 250)).slice(0, 12), 0.1), []);
});

test("stills are spread out and shared fairly", () => {
  const at = moments(clip(12, [4]), 4);
  assert.equal(at.length, 4);
  assert.ok(at.every((x, i) => x >= i * 3 && x < (i + 1) * 3 && Math.abs(x - 4) >= 0.2));
  assert.deepEqual(share([16, 2, 16], 12), [5, 2, 5]);
  assert.deepEqual(share([1, 2], 48), [1, 2]);
});

test("captions keep every word and cover the whole line", () => {
  const text = "పొద్దున్నే నాలుగున్నరకే షట్టర్ లేస్తది... బస్సు కంటే ముందు, టీ రెడీ!";
  const rows = captions(text);
  assert.equal(rows.map((r) => r.text).join(" "), text);
  assert.ok(rows[0].from === 0 && rows.at(-1)!.to === 1 && rows.length > 2);
});

const parts = (n: number) => Array.from({ length: n }, () => ({ say: "ఇది ఒక మంచి టీ", meaning: "A good tea", screen: "టీ", emotion: "warm" as const, frames: [2] }));

test("a script is repaired where it can be, and refused where it can't", () => {
  const slots = templates.shop.slots;
  assert.equal(tidy(parts(3), slots, 8, "te-IN"), null, "wrong number of parts");
  const mixed = parts(4); mixed[1].say = "यह गलत लिपि है";
  assert.equal(tidy(mixed, slots, 8, "te-IN"), null, "wrong script");
  const odd = parts(4); odd[2].frames = [99, -1];
  const fixed = tidy(odd, slots, 8, "te-IN")!;
  assert.ok(fixed[2].frames.every((n) => n >= 1 && n <= 8));
  assert.equal(fixed[1].screen, "", "no words where the template has none");
});

const request = { idea: "A tea stall in Warangal", language: "te-IN", speaker: "man", template: { id: "shop" }, sheets: ["data:image/jpeg;base64,AAAA"], frames: [{ clip: 0, at: 1, note: "the owner" }, { clip: 1, at: 0 }] };

test("a Short request is checked before it costs anything", () => {
  const good = shortInput.parse(request);
  assert.equal(slotsOf(good.template).length, 4);
  const text = brief(good, slotsOf(good.template));
  assert.match(text, /clip 1: stills 1 to 1\. The creator says: the owner/);
  assert.match(text, new RegExp(`About ${wordsFor(3, "te-IN")} words`));
  for (const bad of [{ sheets: ["https://example.com/a.jpg"] }, { sheets: Array(5).fill(request.sheets[0]) }, { template: { id: "nope" } }, { frames: [] }, { idea: "hi" }])
    assert.equal(shortInput.safeParse({ ...request, ...bad }).success, false);
});

test("clock times are given in words people really use", () => {
  assert.match(clockWords("opens at 4:30 every morning", "hi-IN"), /साढ़े चार बजे/);
  assert.match(clockWords("opens at 1.30", "te-IN"), /ఒకటిన్నర/);
  assert.match(clockWords("from 5 am to 17:00", "ta-IN"), /5 = அஞ்சு மணி; 17:00 = அஞ்சு மணி/);
  assert.equal(clockWords("30 years and 10 rupees", "te-IN"), "");
  assert.ok(strayQuarter("सवा चार बजे केतली", "at 4:30", "hi-IN"));
  assert.ok(!strayQuarter("सवा चार बजे केतली", "at 4:15", "hi-IN"));
  assert.ok(!strayQuarter("साढ़े चार बजे", "at 4:30", "hi-IN"));
});

test("local speech doesn't bring people into the story", () => {
  const input = shortInput.parse({ ...request, place: "telangana" });
  const text = brief(input, slotsOf(input.template));
  assert.match(text, /వచ్చాడు = వచ్చిండు/);
  assert.match(text, /అమ్మాయి = పోరి\./);
  assert.ok(!/నాయిన|పైసలు/.test(text));
  assert.ok(strayFather("నాయిన నాలుగున్నరకే లేచి", "Yadagiri's mother's kettle"));
  assert.ok(!strayFather("నాయిన నాలుగున్నరకే లేచి", "my father's stall"));
});

test("beats of a long recording are found without drifting", () => {
  // Five parts of speech with a short pause after each, and a tiny breath inside the longest.
  const plan = [[2, 0.4], [1.5, 0.15], [2.5, 0.5], [3, 0.35], [1.2, 0.6], [2.2, 0]];
  const sound: number[] = [], starts = [0];
  for (const [talk, quiet] of plan) {
    for (let i = 0; i < talk * 24000; i++) sound.push(Math.sin(i / 20) * 9000);
    for (let i = 0; i < quiet * 24000; i++) sound.push(0);
    starts.push(sound.length / 24000);
  }
  const buffer = Buffer.alloc(sound.length * 2);
  sound.forEach((v, i) => buffer.writeInt16LE(Math.round(v), i * 2));
  // The second and third pieces are one part. Lengths are a little off, as real ones are.
  const found = beatTimes(buffer, [21, 38, 31, 13, 21]);
  [starts[0], starts[1], starts[3], starts[4], starts[5]].forEach((want, i) => assert.ok(Math.abs(found[i] - want) < 0.1, `${found} / ${starts}`));
});

test("a script too thin for its template is noticed", () => {
  const slots = slotsOf({ id: "shop" }), words = (n: number) => ({ say: Array(n).fill("టీ").join(" ") });
  assert.equal(tooThin([4, 5, 6, 8].map(words), slots, "te-IN"), false, "23 of 27 words ran for 17 seconds");
  assert.equal(tooThin([3, 4, 4, 5].map(words), slots, "te-IN"), true, "16 words end about five seconds early");
});
