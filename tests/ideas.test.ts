import assert from "node:assert/strict";
import { test } from "node:test";
import { enough, fromClips, ideasFor } from "../lib/ideas.ts";
import { templateIds } from "../lib/templates.ts";

test("every way to make a Short offers ideas that work as they are", () => {
  for (const choice of [...templateIds, "video", "own"]) {
    const ideas = ideasFor(choice);
    assert.equal(ideas[0], fromClips);
    assert.equal(new Set(ideas).size, 3);
    assert.ok(ideas.every(enough));
  }
});

test("an empty or tiny description isn't enough", () => {
  assert.equal(enough("   "), false);
  assert.equal(enough("tea"), false);
});
