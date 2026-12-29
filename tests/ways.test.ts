import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { shouldStartTour, tours } from "../app/tours.ts";
import { find, guides, places, quick } from "../app/places.ts";

test("every tool in the menu has a page and its own first steps", () => {
  assert.equal(new Set(places.map((p) => p.id)).size, 10);
  for (const p of places) {
    assert.ok(existsSync(new URL(`../app/${p.id}/page.tsx`, import.meta.url)), p.id);
    assert.ok(guides[p.id].steps.length >= 3 && guides[p.id].steps.length <= 4, p.id);
  }
});
test("every tool has a short walkthrough", () => {
  for (const p of [...places, { id: "lab" as const }]) {
    const stops = tours[p.id];
    assert.ok(stops.length >= 3 && stops.length <= 5, p.id);
    for (const s of stops) assert.ok(s.title.length <= 40 && s.text.length <= 130, s.title);
  }
});
test("Voice Lab remembers a separate visit and allows replay without storage", () => {
  const key = "prabhav-tour-lab";
  const seen = new Set(["prabhav-tour-editor"]);
  const read = (id: string) => seen.has(id) ? "seen" : null;
  assert.ok(shouldStartTour(key, false, read));
  seen.add(key);
  assert.equal(shouldStartTour(key, false, read), false);
  assert.ok(shouldStartTour(key, true, read));
  const blocked = () => { throw new Error("Storage unavailable"); };
  assert.equal(shouldStartTour(key, false, blocked), false);
  assert.ok(shouldStartTour(key, true, blocked));
});
test("help finds an answer from a whole question or one word", () => {
  const first = (words: string) => find(words)[0]?.ask;
  assert.equal(first("how do I add captions to my video?"), "How do I add captions?");
  assert.equal(first("subtitles"), "How do I add captions?");
  assert.equal(first("dubbing"), "How do I change a video’s language?");
  assert.equal(first("send whatsapp voice note"), "How do I send a voice message on WhatsApp?");
  assert.equal(first("undo"), "How do I undo something?");
  assert.equal(first("rate limit"), "Why does it say Rate limit hit?");
  assert.equal(find("  ").length, quick.length);
  assert.deepEqual(find("zebra"), []);
});
test("help only links to pages that exist", () => {
  for (const q of quick) if (q.to && !q.to[0].includes("#")) assert.ok(existsSync(new URL(`../app${q.to[0]}/page.tsx`, import.meta.url)), q.to[0]);
});

test("the home page explains every tool, with a real picture of each for both sizes", async () => {
  const fs = await import("node:fs"), { places: every } = await import("../app/places.ts"), page = fs.readFileSync("app/toolbox.tsx", "utf8");
  const shown = [...page.matchAll(/id: "([a-z]+)", name: "([^"]+)"/g)].map(([, id, name]) => ({ id, name }));
  for (const p of every) assert.ok(shown.some((t) => t.id === p.id && t.name === p.name), `${p.name} is missing`);
  for (const t of shown) for (const size of ["", "-phone"]) assert.ok(fs.existsSync(`public/tools/screens/${t.id}${size}.jpg`), t.id + size);
});
