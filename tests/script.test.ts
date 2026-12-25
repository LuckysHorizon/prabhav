import assert from "node:assert/strict";
import { test } from "node:test";
import { scriptInput, strayPrice } from "../lib/script.ts";

test("a price nobody gave is caught", () => {
  assert.ok(strayPrice("పది రూపాయలకే కప్పు", "Raju tea stall, ginger tea"));
  assert.ok(!strayPrice("పది రూపాయలకే కప్పు", "Tea for 10"));
  assert.ok(!strayPrice("అల్లం టీ తాగండి", "Raju tea stall"));
});

test("a script needs an idea and a real picture", () => {
  assert.ok(scriptInput.safeParse({ idea: "A tea stall", language: "te-IN", seconds: 20 }).success);
  assert.ok(!scriptInput.safeParse({ idea: "A", language: "te-IN", seconds: 20 }).success);
  assert.ok(!scriptInput.safeParse({ idea: "A tea stall", language: "te-IN", seconds: 20, sheet: "https://example.com/a.jpg" }).success);
});
