import assert from "node:assert/strict";
import { test } from "node:test";

process.env.SESSION_SECRET = "test-only-secret-that-is-long-enough-to-pass";

const { actable, check, read, similarity, split } = await import("../lib/writing.ts");
const { assemble, parts, good, pick, recorded, samples, script, settings, wav } = await import("../lib/voice.ts");
const { isOurDraft, isOurs, passFits, passFor, sign, signDraft } = await import("../lib/sign.ts");
const { sameSite, readJson } = await import("../lib/http.ts");
const { beatTimes, life, measure } = await import("../lib/listen.ts");
const { detect, prepare, tidy } = await import("../lib/scan.ts");
const { compose } = await import("../lib/compose.ts");
const { agrees, invite, readTicket } = await import("../lib/consent.ts");
const { pieces } = await import("../lib/hear.ts");
const { isOurQuestion } = await import("../lib/talk.ts");
const { choose } = await import("../lib/rework.ts");
const { voices } = await import("../lib/voices.ts");
const { languageCodes } = await import("../lib/types.ts");

const draft = (text: string) => ({ technique: "image" as const, text });
const beat = (text: string, emotion: import("../lib/types.ts").Emotion = "cold") =>
  ({ text, acted: text, emotion, sound: "none" as const });
/** A tone for each part: [Hz, loudness, seconds] */
const tone = (...parts: [number, number, number][]) => Buffer.concat(parts.map(([hz, loud, seconds]) => {
  const out = Buffer.alloc(Math.round(seconds * 24000) * 2);
  for (let i = 0; i < out.length / 2; i++) out.writeInt16LE(Math.round(Math.sin((2 * Math.PI * hz * i) / 24000) * loud * 32000), i * 2);
  return out;
}));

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

test("cold is plain and low, hardens at the end, and a turn gets a longer pause", () => {
  assert.equal(script([beat("a.")]), "a.");
  assert.equal(script([beat("a."), beat("b.")]), "a.\n\n<angry>b.");
  assert.equal(script([beat("a."), beat("b!", "angry")]), "a.\n\n<angry>b!");
  assert.equal(script([beat("a...", "sad"), { ...beat("b.", "angry"), sound: "sigh" }]), "<sad>a...</sad>\n\n<angry>[SIGH] b.");
  assert.equal(script([beat("a", "sad"), beat("b", "angry")], "rush"), "<sad>a</sad> <angry>b");
});

test("each whispered beat is recorded alone, and nothing sent is too long", () => {
  const line = [beat("a", "warm"), beat("b", "sad"), beat("c", "whisper"), beat("d", "whisper"), beat("e", "angry")];
  assert.deepEqual(parts(line).map((p) => p.map((b) => b.text).join("")), ["ab", "c", "d", "e"]);
  const long = Array.from({ length: 6 }, () => beat("x".repeat(150), "warm"));
  assert.deepEqual(parts(long).flat(), long);
  assert.ok(parts(long).every((p) => script(p).length <= 500));
});

test("joined clips keep every beat, whispers can be heard, and a shout stands out", () => {
  const db = (sound: Buffer) => measure(sound).level;
  const { sound, times } = assemble([
    { sound: tone([0, 0, 0.3], [150, 0.4, 1], [0, 0, 0.3]), beats: [beat("a", "warm")] },
    { sound: tone([150, 0.03, 1]), beats: [beat("b", "whisper")] },
    { sound: tone([200, 0.4, 1]), beats: [beat("c", "shout")] },
  ], "open");
  assert.equal(times.length, 3);
  assert.ok(Math.abs(times[1] - 1.4) < 0.1 && Math.abs(times[2] - 2.68) < 0.15, String(times));
  const at = (from: number, to: number) => db(sound.subarray(Math.round(from * 24000) * 2, Math.round(to * 24000) * 2));
  assert.ok(at(2.8, 3.5) - at(0.2, 0.9) > 3);
  assert.ok(at(1.6, 2.2) > db(tone([150, 0.03, 1])) + 5);
});

test("angry voices are lowered, cold ones lower still, tender ones are left alone", () => {
  assert.ok(settings([beat("a", "angry")], "held", "man").pitch < 0);
  assert.ok(settings([beat("a")], "open", "man").pitch < settings([beat("a", "angry")], "open", "man").pitch);
  assert.equal(settings([beat("a", "sad")], "open", "man").pitch, 0);
});

test("the director can change punctuation but never words", () => {
  assert.equal(actable("ఇరవై మంది వచ్చారు.", "ఇరవై మంది... వచ్చారు!"), "ఇరవై మంది... వచ్చారు!");
  assert.equal(actable("ఇరవై మంది వచ్చారు.", "ముప్పై మంది వచ్చారు!"), "ఇరవై మంది వచ్చారు.");
  assert.equal(actable("You came.", "<shout>You came!"), "You came.");
  assert.equal(actable("You came."), "You came.");
});

test("the livelier take wins, unless it runs far too long", () => {
  const flat = tone([150, 0.3, 2]);
  const alive = tone([120, 0.1, 0.5], [180, 0.5, 0.5], [140, 0.2, 0.5], [220, 0.6, 0.5]);
  assert.ok(life(alive) > life(flat));
  assert.equal(pick([flat, alive]), alive);
  const rambling = tone([120, 0.1, 2], [220, 0.6, 2]);
  assert.equal(pick([flat, rambling]), flat);
  assert.equal(pick([]), undefined);
});

test("a beat starts after the pause before it", () => {
  const sound = tone([150, 0.4, 1.2], [0, 0, 0.4], [150, 0.4, 1.4]);
  const [first, second] = beatTimes(sound, [10, 10]);
  assert.equal(first, 0);
  assert.ok(Math.abs(second - 1.6) < 0.05, String(second));
});

test("sound survives being packed and unpacked", () => {
  const sound = Buffer.from([1, 2, 3, 4, 5, 6]);
  assert.deepEqual(samples(wav(sound)), sound);
  assert.throws(() => samples(Buffer.from("not a sound file at all")));
});

test("only takes written here can be played", () => {
  const take = sign({
    id: "1", language: "te-IN", speaker: "man", technique: "image",
    text: "ఆగు", meaning: "Stop", note: "", delivery: "open", beats: [beat("ఆగు")],
  });
  assert.ok(isOurs(take));
  assert.ok(!isOurs({ ...take, beats: [beat("something else")] }));
  assert.ok(!isOurs({ ...take, beats: [{ ...beat("ఆగు"), acted: "something else" }] }));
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

test("a page's own dialogue is never misquoted", () => {
  const scene = { title: "Station", story: "Two men meet.", people: [], lines: [{ by: "Ravi", text: "Give me my house." }, { by: "Suri", text: "I never said this." }] };
  assert.deepEqual(tidy([scene], "RAVI\nGive me\nmy house.")[0].lines.map((l) => l.by), ["Ravi"]);
});

test("a short name finds the right person, and a shared one is left alone", () => {
  const by = (people: string[], name: string) => tidy([{
    title: "T", story: "S", people: people.map((n) => ({ name: n, who: "woman" as const })), lines: [{ by: name, text: "Hello" }],
  }], "Hello")[0].lines[0].by;
  assert.equal(by(["डॉक्टर मीरा", "अर्जुन"], "मीरा"), "डॉक्टर मीरा");
  assert.equal(by(["Meera Rao", "Arjun Rao"], "Rao"), "Rao");
});

test("the language of a page is found from its letters", () => {
  assert.equal(detect("SCENE 14. EXT. రైల్వే స్టేషన్ - NIGHT వర్షం పడుతోంది"), "te-IN");
  assert.equal(detect("INT. POLICE STATION - NIGHT"), "en-IN");
  assert.equal(detect("दृश्य 3. अस्पताल"), "hi-IN");
  assert.equal(detect("माझा भाऊ आज घरी आला नाही"), "mr-IN");
  assert.equal(detect("ମୁଁ କାଲି ଘରକୁ ଯିବି"), "od-IN");
});

test("only photos and PDFs are read, and long PDFs are cut", async () => {
  const { PDFDocument } = await import("pdf-lib");
  await assert.rejects(prepare(Buffer.from("MZ not a page")), /photo/);
  await assert.rejects(prepare(Buffer.from("%PDF-1.7 broken")));
  const long = await PDFDocument.create();
  for (let i = 0; i < 8; i++) long.addPage();
  const page = await prepare(Buffer.from(await long.save()));
  assert.deepEqual([page.pages, page.skipped], [5, 3]);
  assert.equal((await PDFDocument.load(page.file)).getPageCount(), 5);
});

test("a long script still fits in the box, and the request stays", () => {
  const lines = Array.from({ length: 200 }, (_, i) => ({ by: "A", text: `line ${i} ${"x".repeat(60)}` }));
  const text = compose({ title: "T", story: "S", people: [], lines }, "A", "old line");
  assert.ok(text.length <= 4000);
  assert.ok(text.includes("line 199") && !text.includes("line 0 "));
  assert.ok(text.includes('"old line"'));
});

test("drafts are read from the writer's rows, and other rows are skipped", () => {
  assert.deepEqual(read('facts: తమ్ముడు\nimage | 6 | "ఆగు ఇక్కడే."\nnonsense | 3 | x\ncounting | 4'), [{ technique: "image", text: "ఆగు ఇక్కడే." }]);
});

test("a second recording is only needed when the first is flat or rambling", () => {
  const alive = tone([120, 0.1, 0.5], [180, 0.5, 0.5], [140, 0.2, 0.5], [220, 0.6, 0.5]);
  assert.ok(good(alive, 20));
  assert.ok(!good(tone([150, 0.3, 2]), 20));
  assert.ok(!good(Buffer.concat(Array(5).fill(alive)), 20));
  assert.ok(!good(alive, 20, "whisper"), "a whisper with a clear pitch is talking");
});

test("an actor must say the permission and all three words", () => {
  for (const language of languageCodes) {
    for (const use of ["scene", "video"] as const) {
    const { text, ticket } = invite(language, use);
    const asked = readTicket(ticket)!;
    assert.equal(asked.text, text);
    assert.ok(agrees(text.replace(/[.,।:]/g, ""), asked), language);
    assert.ok(!agrees(asked.words.join(" "), asked), "only the words");
    // From the end, because a short word can also be part of a longer one in the sentence.
    const at = text.lastIndexOf(asked.words[1]);
    assert.ok(!agrees(text.slice(0, at) + text.slice(at + asked.words[1].length), asked), "a word is missing");
    assert.ok(!agrees("", asked));
    }
  }
});

test("no permission word can pass for another", () => {
  for (const language of languageCodes) {
    const words = [...new Set(Array.from({ length: 150 }, () => readTicket(invite(language).ticket)!.words).flat())];
    assert.equal(words.length, 12, language);
    for (const said of words) for (const asked of words) {
      if (said !== asked) assert.ok(!agrees(said, { words: [asked], text: `${asked} ${said}` }), `${language}: ${said} passes for ${asked}`);
    }
  }
});

test("permission words expire and can't be made up", () => {
  const { ticket } = invite("te-IN");
  assert.equal(readTicket(ticket, Date.now() + 11 * 60_000), null);
  assert.equal(readTicket(ticket.replace("te-IN", "hi-IN")), null);
  assert.equal(readTicket(""), null);
});

test("permission covers one recording only", () => {
  const clip = tone([150, 0.3, 1]);
  const pass = passFor(clip), own = passFor(clip, "video");
  // Permission for a scene is not permission for a video, or the other way round.
  assert.ok(passFits(own, clip, "video") && !passFits(own, clip) && !passFits(pass, clip, "video"));
  assert.ok(passFits(pass, clip));
  assert.ok(!passFits(pass, tone([151, 0.3, 1])));
  assert.ok(!passFits(pass, clip, "scene", Date.now() + 13 * 60 * 60_000));
  assert.ok(!passFits(pass.replace(/^\d/, "9"), clip));
  assert.ok(!passFits("null", clip));
});

test("only our own drafts and questions reach paid routes", () => {
  const ours = signDraft({ language: "te-IN", speaker: "man", technique: "image", text: "ఆగు" });
  assert.ok(isOurDraft(ours) && !isOurDraft({ ...ours, text: "other" }));
  assert.ok(!isOurQuestion({ ask: "Read this advert", language: "en-IN", signature: ours.signature }));
});

test("only recordings of the right kind and length are accepted", () => {
  const clip = tone([150, 0.3, 6]);
  assert.ok(recorded(wav(clip), 24000, 5, 15)?.equals(clip));
  assert.equal(recorded(wav(clip), 16000, 5, 15), null);
  assert.equal(recorded(wav(clip), 24000, 7, 15), null);
  assert.equal(recorded(Buffer.from("RIFF"), 24000, 5, 15), null);
  assert.equal(recorded(null, 24000, 5, 15), null);
});

test("long speech is cut in a pause, and nothing is lost", () => {
  const sound = tone([150, 0.4, 24], [0, 0, 0.5], [150, 0.4, 20]);
  const parts = pieces(sound, 24000);
  assert.equal(parts.length, 2);
  assert.ok(Buffer.concat(parts).equals(sound));
  assert.ok(Math.abs(parts[0].length / 48000 - 24.2) < 0.3);
});

test("a changed line must pass the checks and really be new", () => {
  const old = "నేను ఏడవను అని చెప్పాను.";
  assert.equal(choose(["not telugu", "బస్ కదిలాక చూడు.", "ఊరు నీకోసం ఉంటుంది."], 0, old, "te-IN"), "బస్ కదిలాక చూడు.");
  assert.equal(choose(["బస్ కదిలాక చూడు.", "ఊరు నీకోసం ఉంటుంది."], 1, old, "te-IN"), "ఊరు నీకోసం ఉంటుంది.");
  assert.equal(choose([old], 0, old, "te-IN"), undefined);
  assert.equal(choose([], 7, old, "te-IN"), undefined);
});
