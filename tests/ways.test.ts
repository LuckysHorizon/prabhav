import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { tours } from "../app/tours.ts";
import { find, guides, places, quick } from "../app/places.ts";

test("every tool in the menu has a page and its own first steps", () => {
  assert.equal(new Set(places.map((p) => p.id)).size, 8);
  for (const p of places) {
    assert.ok(existsSync(new URL(`../app/${p.id}/page.tsx`, import.meta.url)), p.id);
    assert.ok(guides[p.id].steps.length >= 3 && guides[p.id].steps.length <= 4, p.id);
  }
});
test("every tool has a short walkthrough", () => {
  for (const p of places) {
    const stops = tours[p.id];
    assert.ok(stops.length >= 3 && stops.length <= 5, p.id);
    for (const s of stops) assert.ok(s.title.length <= 40 && s.text.length <= 130, s.title);
  }
});
test("help finds an answer from a whole question or one word", () => {
  const first = (words: string) => find(words)[0]?.ask;
  assert.equal(first("how do I add captions to my video?"), "How do I add captions?");
  assert.equal(first("subtitles"), "How do I add captions?");
  assert.equal(first("dubbing"), "How do I change a video’s language?");
  assert.equal(first("undo"), "How do I undo something?");
  assert.equal(first("rate limit"), "Why does it say Rate limit hit?");
  assert.equal(find("  ").length, quick.length);
  assert.deepEqual(find("zebra"), []);
});
test("help only links to pages that exist", () => {
  for (const q of quick) if (q.to && !q.to[0].includes("#")) assert.ok(existsSync(new URL(`../app${q.to[0]}/page.tsx`, import.meta.url)), q.to[0]);
});
