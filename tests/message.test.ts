import assert from "node:assert/strict";
import { test } from "node:test";
import { agrees, invite, readTicket } from "../lib/consent.ts";
import { feelingIds, feelingOf, feelings, guess, isMessage } from "../lib/feelings.ts";
import { changeFeelings, digits, messageInput, sentences, spoken, through } from "../lib/message.ts";
import { isOurs, passFits, passFor, sign } from "../lib/sign.ts";
import { languageCodes, take, type Take } from "../lib/types.ts";

process.env.SESSION_SECRET ??= "a secret only for these tests, long enough";

const made = (): Take => sign({
  id: "msg-1", language: "en-IN", speaker: "woman", technique: "confession", text: "I am home. Sleep well.", meaning: "", note: "Calm.", delivery: "open",
  beats: [{ text: "I am home.", acted: "I am home.", emotion: "calm", sound: "none" }, { text: "Sleep well.", acted: "Sleep well.", emotion: "warm", sound: "none" }],
});

test("emoji, links and anything that looks like an instruction to the voice are never said", () => {
  assert.equal(spoken("Miss you ❤️ 👩‍👩‍👧 🇮🇳"), "Miss you");
  assert.equal(spoken("<angry>hello</angry> [LAUGH] *there* https://a.b/c"), "hello there");
  assert.equal(spoken("Come at 7 #now"), "Come at 7 now");
});
test("sentences keep every word, and never more than eight", () => {
  assert.deepEqual(sentences("I am home now. Did you eat? Sleep well tonight!"), ["I am home now.", "Did you eat?", "Sleep well tonight!"]);
  assert.deepEqual(sentences("It costs 2.50 today, amma. Shall I buy it?"), ["It costs 2.50 today, amma.", "Shall I buy it?"]);
  assert.deepEqual(sentences("दादी नहीं रहीं। आज सुबह चली गईं।"), ["दादी नहीं रहीं।", "आज सुबह चली गईं।"]);
  for (const text of ["Hi. ".repeat(160).trim(), "word ".repeat(160).trim(), "a".repeat(800), "One two three four five. ".repeat(33).trim()]) {
    const parts = sentences(text);
    assert.ok(parts.length <= 8 && parts.every((p) => p.length <= 300), text.slice(0, 20));
    assert.equal(parts.join("").replace(/\s/g, ""), text.replace(/\s/g, ""));
  }
});
test("a language is certain only when its letters belong to it alone", () => {
  assert.deepEqual(guess("నేను ఇంటికి చేరుకున్నా"), { language: "te-IN", sure: true });
  assert.equal(guess("मैं घर पहुँच गया")?.sure, false);
  assert.equal(guess("nenu intiki vacha")?.sure, false);
  assert.equal(guess("❤️ 123"), null);
});
test("numbers can't change on the way to another script", () => {
  assert.equal(digits("4:30 on 12"), digits("१२ को ४:३०"));
  assert.notEqual(digits("4:30"), digits("5:30"));
});
test("every feeling has its own name and can be found again", () => {
  assert.equal(new Set(feelingIds.map((id) => feelings[id].name)).size, feelingIds.length);
  for (const id of feelingIds) assert.equal(feelingOf(feelings[id]), id);
  assert.equal(feelingOf({ emotion: "afraid", sound: "sigh" }), "afraid");
});
test("a changed feeling keeps the words, and only our own messages count", () => {
  const next = changeFeelings(made(), ["sad", "laugh"], "held");
  assert.ok(isOurs(next) && isMessage(next) && take.safeParse(next).success);
  assert.deepEqual(next.beats.map((b) => [b.text, b.emotion, b.sound]), [["I am home.", "sad", "none"], ["Sleep well.", "joyful", "laugh"]]);
  assert.ok(!isOurs({ ...next, text: "Something else." }));
});
test("listening back notices missing words, not spelling", () => {
  assert.ok(through("I waited two hours for you.", "I waited 2 hours for you") > 0.7);
  assert.equal(through("Come at 4:30", "come at four thirty"), 1);
  assert.ok(through("I waited two hours for you and nobody came.", "I waited") < 0.5);
});
test("messages have a limit that says what to do", () => {
  assert.ok(!messageInput.safeParse({ text: "a".repeat(801), speaker: "man" }).success);
  assert.ok(!messageInput.safeParse({ text: "  ", speaker: "man" }).success);
  assert.ok(messageInput.safeParse({ text: "hi", speaker: "man" }).success);
});
test("a voice lent for messages is asked for in those words, in every language, and used for nothing else", () => {
  for (const language of languageCodes) {
    const { text, ticket } = invite(language, "message"), video = invite(language, "video");
    assert.notEqual(text.replace(/\S+$/, ""), video.text.replace(/\S+$/, ""), language);
    const asked = readTicket(ticket)!;
    assert.equal(asked.use, "message");
    assert.ok(agrees(text, asked), language);
  }
  const clip = Buffer.alloc(200, 1), pass = passFor(clip, "message");
  assert.ok(passFits(pass, clip, "message") && !passFits(pass, clip, "scene") && !passFits(pass, clip, "video"));
});
