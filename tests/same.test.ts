import assert from "node:assert/strict";
import { test } from "node:test";
import { verdict } from "../lib/same.ts";

const turn = (speaker_id: string, start_time_seconds: number, end_time_seconds: number) => ({ speaker_id, start_time_seconds, end_time_seconds });

test("a voice is copied only when one person is heard on both sides", () => {
  assert.equal(verdict([turn("0", 0, 9), turn("0", 10, 20)], 9.5, 21), "same");
  assert.equal(verdict([turn("0", 0, 20)], 9.5, 21), "same");
  assert.equal(verdict([turn("0", 0, 9), turn("1", 10, 20)], 9.5, 21), "other");
  assert.equal(verdict([turn("0", 0, 9), turn("0", 10, 18), turn("1", 18, 20)], 9.5, 21), "other");
  assert.equal(verdict([turn("0", 0, 9)], 9.5, 21), "unsure");
  assert.equal(verdict([turn("0", 12, 20)], 9.5, 21), "unsure");
  assert.equal(verdict([], 9.5, 21), "unsure");
});
