import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "../app/rehearse/script.ts";
import { caps, kinds } from "../lib/limits.ts";
import { callRupees, canRehearse, lineAddress, request } from "../lib/rehearse.ts";

test("a rehearsal sets aside its whole price, and two fit in a day", () => {
  assert.ok(kinds.rehearse.most >= callRupees);
  assert.ok(kinds.rehearse.most * 2 <= caps().device);
});
test("only Sarvam's own address is passed to the browser", () => {
  const url = new URL(lineAddress("wss://apps.sarvam.ai/api/app-runtime/token/abc", "visitor"));
  assert.equal(url.searchParams.get("user_identifier"), "visitor");
  assert.equal(url.searchParams.get("interaction_type"), "call");
  for (const bad of ["ws://apps.sarvam.ai/x", "wss://apps.sarvam.ai.example.com/x", "https://apps.sarvam.ai/x"]) assert.throws(() => lineAddress(bad, "visitor"));
});
test("rehearsals stay closed until all four settings are there", () => {
  const names = ["SARVAM_AGENTS_KEY", "SARVAM_ORG_ID", "SARVAM_WORKSPACE_ID", "SARVAM_AGENT_ID"];
  const before = names.map((n) => process.env[n]);
  names.forEach((n) => { process.env[n] = "x"; });
  assert.equal(canRehearse(), true);
  for (const n of names) { process.env[n] = " "; assert.equal(canRehearse(), false); process.env[n] = "x"; }
  names.forEach((n, i) => { if (before[i] === undefined) delete process.env[n]; else process.env[n] = before[i]; });
});
test("a scene needs a few words and two people", () => {
  const good = { scene: "I tell my father I sold his scooter.", you: "The daughter", partner: "Her father", language: "te-IN" };
  assert.equal(request.safeParse(good).success, true);
  for (const bad of [{ scene: "hi" }, { you: " " }, { partner: "" }, { language: "fr-FR" }, { scene: "a".repeat(601) }]) assert.equal(request.safeParse({ ...good, ...bad }).success, false);
});
test("a line finished after a pause replaces its first half", () => {
  const start = [{ who: "you", text: "पैसे चाहिए थे।" }, { who: "partner", text: "अरे, पर..." }] as const;
  const whole = { who: "you", text: "पैसे चाहिए थे और कोई रास्ता नहीं था।" } as const;
  assert.deepEqual(join([...start], whole), [whole]);
  assert.equal(join([...start], { who: "you", text: "माफ़ कर दो।" }).length, 3);
  assert.deepEqual(join([{ who: "partner", text: "One." }], { who: "partner", text: "Two." }), [{ who: "partner", text: "One. Two." }]);
});
