import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { saathiInput, settle, type Deed } from "../lib/saathi.ts";
import { languageCodes } from "../lib/types.ts";

const input = { seconds: 20, at: 7, lines: [{ at: 1, text: "एक आदमी चाय बनाता है।" }, { at: 9, text: "वह हँसता है।" }] };
const said = (deed: Deed, more: Partial<{ line: number; at: number; text: string; english: string; language: string }> = {}) =>
  settle({ deed, line: 0, at: -1, text: "", english: "", language: "", ...more }, input, "hi-IN", "जो कहा गया");

test("a line that isn't there is never changed or removed", () => {
  for (const line of [0, 3, -1, 99]) {
    assert.equal(said("remove", { line }).deed, "unclear");
    assert.equal(said("change", { line, text: "वह बैठा है।" }).deed, "unclear");
  }
  assert.deepEqual([said("remove", { line: 2 }).deed, said("remove", { line: 2 }).line], ["remove", 1]);
});

test("a new line must be in the language of the video's descriptions", () => {
  assert.equal(said("change", { line: 1, text: "A man makes tea." }).deed, "unclear");
  assert.equal(said("add", { text: "" }).deed, "unclear");
  assert.equal(said("change", { line: 1, text: "रमेश चाय बनाता है।" }).text, "रमेश चाय बनाता है।");
});

test("a line is added at the moment asked for, or at the current one", () => {
  const text = "वह हाथ हिलाता है।";
  assert.equal(said("add", { text, at: 12 }).at, 12);
  assert.equal(said("add", { text }).at, 7);
  assert.equal(said("add", { text, at: 500 }).at, 7);
});

test("reading, questions and languages fall back safely", () => {
  assert.equal(said("read", { line: 0 }).line, -1);
  assert.equal(said("read", { line: 2 }).line, 1);
  assert.equal(said("ask").text, "जो कहा गया");
  assert.equal(said("language", { language: "xx" }).deed, "unclear");
  assert.equal(said("language", { language: "ta-IN" }).language, "ta-IN");
});

test("a request is either spoken or typed, never both or neither", () => {
  const base = { language: "hi-IN", seconds: 10, at: 0, lines: [] };
  assert.ok(saathiInput.safeParse({ ...base, typed: "Describe it" }).success);
  assert.ok(saathiInput.safeParse({ ...base, sound: "AAAA" }).success);
  assert.ok(!saathiInput.safeParse(base).success);
  assert.ok(!saathiInput.safeParse({ ...base, typed: "a", sound: "AAAA" }).success);
});

test("every phrase is written and recorded in all 11 languages", () => {
  const phrases = JSON.parse(readFileSync("app/saathi/phrases.json", "utf8")) as Record<string, Record<string, string>>;
  const ids = Object.keys(phrases["en-IN"]);
  for (const code of languageCodes) for (const id of ids) {
    const file = `public/saathi/${code.slice(0, 2)}/${id}.mp3`;
    assert.ok(phrases[code]?.[id], `${code} ${id} has no words`);
    assert.ok(existsSync(file) && statSync(file).size > 4000, `${file} is missing`);
    if (code !== "en-IN") assert.doesNotMatch(phrases[code][id].replaceAll("AI", ""), /[A-Za-z]/, `${code} ${id} has English letters`);
  }
});
