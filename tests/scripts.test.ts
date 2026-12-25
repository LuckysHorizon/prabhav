import assert from "node:assert/strict";
import { test } from "node:test";
import { fromRight } from "../app/looks/order.ts";
import { captionsFrom, drawnOf, scriptOf } from "../lib/editor.ts";
import { captionsInput } from "../lib/letters.ts";
import { heardCodes } from "../lib/revoice.ts";
import { captionOnly, captionOnlyCodes, drawings, languageCodes, leftward } from "../lib/types.ts";

test("captions cover every language Sarvam hears", () => {
  assert.deepEqual([...languageCodes, ...captionOnlyCodes].sort(), [...heardCodes].sort());
  assert.equal(heardCodes.length, 23);
  for (const code of captionOnlyCodes) {
    assert.ok(drawings[captionOnly[code].drawn]);
    assert.ok(captionsInput.safeParse({ do: "translate", lines: ["ok"], from: "te-IN", to: code }).success);
  }
});

test("each language's own name is in the letters it is drawn with", () => {
  for (const code of captionOnlyCodes) assert.match(captionOnly[code].own, drawings[captionOnly[code].drawn].script, code);
});

test("letters decide how words are drawn, and never pick a voice that doesn't exist", () => {
  assert.equal(drawnOf("ہم صبح 5 بجے کھلتے ہیں۔", "en-IN"), "ur-IN");
  assert.equal(drawnOf("ᱟᱞᱮ ᱫᱚ ᱥᱮᱛᱟᱜ", "hi-IN"), "sat-IN");
  assert.equal(drawnOf("ꯑꯩꯈꯣꯏ ꯑꯌꯨꯛ", "hi-IN"), "mni-IN");
  assert.equal(drawnOf("आज 5 रुपये", "mr-IN"), "mr-IN");
  assert.equal(scriptOf("ہم صبح کھلتے ہیں", "en-IN"), "en-IN");
  assert.ok(leftward("ur-IN") && !leftward("hi-IN") && !leftward("sat-IN"));
});

test("a right-to-left row starts at its right end", () => {
  const word = (text: string, wide: number) => ({ text, wide });
  assert.deepEqual(fromRight([word("ہم", 20), word("صبح", 30), word("5", 10)], 5), [50, 15, 0]);
  // "Tea Shop" stays in reading order inside the row.
  assert.deepEqual(fromRight([word("یہ", 20), word("Tea", 30), word("Shop", 40), word("ہے۔", 10)], 5), [95, 15, 50, 0]);
  assert.deepEqual(fromRight([], 5), []);
});

test("sentences end in these scripts too", () => {
  const said = (text: string) => text.split(" ").map((t, i) => ({ text: t, start: i * 0.3, end: i * 0.3 + 0.3 }));
  for (const [text, code] of [["ہم کھلتے ہیں۔ آپ آئیں", "ur-IN"], ["ᱟᱞᱮ ᱫᱚ᱾ ᱥᱮᱛᱟᱜ ᱨᱮ", "sat-IN"], ["ꯑꯩꯈꯣꯏ ꯍꯥꯡꯉꯤ꯫ ꯑꯌꯨꯛ ꯗ", "mni-IN"]] as const) {
    const made = captionsFrom(said(text), code, 26);
    assert.equal(made.length, 2, code);
    assert.equal(made[0].language, code);
  }
});
