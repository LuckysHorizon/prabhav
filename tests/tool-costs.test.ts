import test from "node:test";
import assert from "node:assert/strict";
import { places } from "../app/places.ts";
import { costs, inr, reduction } from "../lib/tool-costs.ts";
import { callRupees } from "../lib/rehearse.ts";

test("every landing tool has a scoped cost and a saving", () => {
  assert.deepEqual(Object.keys(costs).sort(), [...places.map(p => p.id), "lab", "agents"].sort());
  for (const row of Object.values(costs)) {
    assert.ok(row.task && row.saving);
    assert.equal(row.cost === 0, row.basis === "Local");
    assert.ok((row.high ?? row.cost) >= row.cost);
  }
});

test("budget examples keep paise and distinguish zero from a live pair", () => {
  assert.equal(inr(costs.lab.cost), "₹0.36");
  assert.equal(costs.rehearse.cost, callRupees);
  assert.equal(inr(costs.saathi.cost), "₹0.05");
  assert.equal(inr(costs.editor.cost), "₹0");
  assert.equal(reduction, 49);
});
