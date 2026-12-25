import assert from "node:assert/strict";
import { test } from "node:test";
import { choose, captionsInput, off, sound } from "../lib/letters.ts";
import { languageCodes, type Language } from "../lib/types.ts";

test("every script can be spelled by its sound", () => {
  const said: [Language, string, string][] = [
    ["te-IN", "చూడండి", "choodandi"], ["hi-IN", "कुछ", "kuchh"], ["ta-IN", "வாங்க", "vaangka"], ["bn-IN", "দেখুন", "dekhun"], ["mr-IN", "चहा", "chahaa"],
    ["gu-IN", "જુઓ", "juo"], ["kn-IN", "ನೋಡಿ", "nodi"], ["ml-IN", "വന്നു", "vannu"], ["pa-IN", "ਦੇਖੋ", "dekho"], ["od-IN", "ଦେଖନ୍ତୁ", "dekhantu"],
  ];
  for (const [language, word, spelled] of said) assert.equal(sound(word, language), spelled);
  assert.equal(said.length, languageCodes.length - 1);
});

test("a different word is never taken for the one that was said", () => {
  assert.equal(off("చూడండి", "chudandi", "te-IN"), 0);
  assert.ok(off("చూడండి", "dekha", "te-IN") > 2);
  assert.equal(choose("తాగి చూడండి!", "te-IN", "taagi dekha!").text, "taagi choodandi!");
  assert.deepEqual(choose("తాగి చూడండి!", "te-IN", "thaagi chudandi!"), { text: "thaagi chudandi!", sure: true });
});

test("English words, numbers and names keep their usual spelling", () => {
  assert.deepEqual(choose("నేను hackathon ప్రాజెక్ట్ బిల్డ్ చేస్తున్నా 5", "te-IN", "nenu hackathon project build chesthunna 5"), { text: "nenu hackathon project build chesthunna 5", sure: true });
});

test("a line with a word too many falls back, so words keep their moments", () => {
  const line = "ଥରେ ଆସି ଚା ପିଇ ଦେଖନ୍ତୁ", { text, sure } = choose(line, "od-IN", "thare aasi chaa pii dei dekhnatu", "Thare aasi cha pi dekhen");
  assert.equal(sure, false);
  assert.equal(text, "Thare aasi cha pi dekhantu");
  assert.equal(text.split(" ").length, line.split(" ").length);
});

test("caption requests stay small and ask for something we can do", () => {
  const ok = (wish: object) => captionsInput.safeParse(wish).success;
  assert.ok(ok({ do: "letters", lines: ["ok"], language: "te-IN" }));
  assert.ok(ok({ do: "translate", lines: ["ok"], from: "ur-IN", to: "mai-IN" }));
  assert.ok(!ok({ do: "translate", lines: ["ok"], from: "te-IN", to: "hi-IN" }));
  assert.ok(!ok({ do: "letters", lines: Array(6).fill("a".repeat(299)), language: "te-IN" }));
});
