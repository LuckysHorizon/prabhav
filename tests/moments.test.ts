import assert from "node:assert/strict";
import { test } from "node:test";
import { apart, fitMoment, lengthOf, request, safeTitle } from "../lib/moments.ts";

// Twenty sentences of six seconds each, with a second between them.
const lines = Array.from({ length: 20 }, (_, i) => ({ text: `Sentence ${i}.`, from: i * 7, to: i * 7 + 6 }));

test("a moment is made of whole sentences and runs 15 to 60 seconds", () => {
  assert.deepEqual(fitMoment(lines, 2, 6), { first: 2, last: 6 });
  assert.deepEqual(fitMoment(lines, 6, 2), { first: 2, last: 6 });
  const long = fitMoment(lines, 0, 19)!;
  assert.equal(long.first, 0);
  assert.ok(lengthOf(lines, long) <= 60);
  assert.deepEqual(fitMoment(lines, 4, 4), { first: 4, last: 6 });
  assert.deepEqual(fitMoment(lines, 19, 19), { first: 17, last: 19 });
});

test("moments that can't be used are dropped", () => {
  assert.equal(fitMoment(lines, -1, 3), null);
  assert.equal(fitMoment(lines, 18, 20), null);
  assert.equal(fitMoment(lines.slice(0, 1), 0, 0), null);
  assert.equal(fitMoment([{ text: "One endless sentence", from: 0, to: 80 }], 0, 0), null);
});

test("the best moments are kept, and none share a sentence", () => {
  const ranked = [{ first: 5, last: 8 }, { first: 8, last: 11 }, { first: 0, last: 4 }, { first: 9, last: 12 }];
  assert.deepEqual(apart(ranked), [{ first: 5, last: 8 }, { first: 0, last: 4 }, { first: 9, last: 12 }]);
  assert.equal(apart(ranked, 1).length, 1);
});

test("a title can't bring in a number nobody said", () => {
  assert.equal(safeTitle("Tea for 10 rupees", "One tea is 10 rupees"), "Tea for 10 rupees");
  assert.equal(safeTitle("Tea for 12 rupees", "One tea is 10 rupees"), "");
  assert.equal(safeTitle("१० रुपये की चाय", "एक चाय 10 रुपये"), "१० रुपये की चाय");
  assert.equal(safeTitle("౧౨ గంటలు", "12 గంటలు పట్టింది"), "౧౨ గంటలు");
  assert.equal(safeTitle('"The kettle"\n#chai', "the kettle"), "The kettle chai");
});

test("sentences must be in order", () => {
  assert.equal(request.safeParse({ lines }).success, true);
  assert.equal(request.safeParse({ lines: [...lines].reverse() }).success, false);
  assert.equal(request.safeParse({ lines: [] }).success, false);
});
