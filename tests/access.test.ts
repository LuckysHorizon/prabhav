import assert from "node:assert/strict";
import { test } from "node:test";
import { accessInput, checked, finishedAt, flashes, functions, rowsOf, tools, type AccessEvent, type Look } from "../lib/access.ts";
import { relay, sessionOf, ticket } from "../lib/agents.ts";
import { arrange, sourceAt } from "../lib/describe.ts";
import { Meter } from "../lib/sarvam.ts";

process.env.SESSION_SECRET ??= "a secret only for these tests, long enough";

test("a fix is only shown when a finished video has it", () => {
  const row = { state: "fixed" as const, note: "Captions added." };
  assert.equal(checked({}, { hear: row }, null).report.hear, undefined);
  assert.match(checked({}, { hear: row }, { captions: false, descriptions: true }).refused, /hear/);
  assert.equal(checked({}, { hear: row }, { captions: true, descriptions: false }).report.hear?.state, "fixed");
  // Prabhav can't take flashing out of a video, so that is never "fixed".
  assert.equal(checked({}, { flash: row }, { captions: true, descriptions: true }).report.flash, undefined);
  const before = { see: { state: "missing" as const, note: "Nothing says what is shown." } };
  assert.deepEqual(checked(before, { see: row }, null).report, before);
});

const blink = (perSecond: number, share = 1, seconds = 3): Look[] => Array.from({ length: seconds * 30 }, (_, i) => {
  const lit = Math.floor((i / 30) * perSecond * 2) % 2 === 1;
  return { at: i / 30, light: Float32Array.from({ length: 256 }, (_, n) => lit && n < 256 * share ? 0.9 : 0.1) };
});
test("fast flashing over a large part of the picture is a risk, and slow or small flashing isn't", () => {
  assert.equal(flashes(blink(6)).risky, true);
  assert.equal(flashes(blink(2)).risky, false);
  assert.equal(flashes(blink(6, 0.1)).risky, false);
  assert.deepEqual(flashes([]), { most: 0, at: 0, risky: false });
  // A slow fade is one change, not many.
  assert.equal(flashes(Array.from({ length: 60 }, (_, i) => ({ at: i / 30, light: new Float32Array(256).fill(i / 60) }))).most, 0);
});

test("captions stay in order, never overlap and end with the video", () => {
  const rows = rowsOf([{ text: "भैया, दो चाय देना और थोड़ा जल्दी करना।", from: 1, to: 3 }, { text: "अभी लाया।", from: 3.2, to: 4 }], 17, 4.5);
  rows.forEach((r, i) => { assert.ok(r.to > r.from); if (rows[i + 1]) assert.ok(r.to <= rows[i + 1].from + 1e-9); });
  assert.ok(rows.at(-1)!.to <= 4.5);
});

test("caption times follow the picture when it waits", () => {
  const plan = arrange([{ at: 2, room: 1, long: 4 }], 10, true);
  assert.ok(plan.holds.length);
  for (const at of [0.5, 2.5, 5, 9]) assert.ok(Math.abs(sourceAt(plan, finishedAt(plan, at)) - at) < 1e-6);
  assert.ok(finishedAt(plan, plan.holds[0].at, true) < finishedAt(plan, plan.holds[0].at));
});

test("every tool is described, and no session can be guessed or outlived", () => {
  assert.deepEqual(functions.map((f) => f.name).sort(), Object.keys(tools).sort());
  assert.ok(functions.every((f) => f.description && f.parameters.type === "object"));
  const mine = ticket("01MARMBM8PK33CA1JVD0SCEDNW", 0);
  assert.equal(sessionOf(mine, 1000), "01MARMBM8PK33CA1JVD0SCEDNW");
  assert.throws(() => sessionOf(mine.replace("01M", "02M"), 1000));
  assert.throws(() => sessionOf(mine, 7 * 60 * 60_000));
  assert.equal(accessInput.safeParse({ do: "results", session: mine, request: "../agents", results: [{ id: "a", output: "", failed: false }] }).success, false);
});

test("the browser gets words and tool calls, and a broken stream is an error", async () => {
  const body = (events: object[]) => new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("")).body!;
  const got: AccessEvent[] = [], meter = new Meter();
  await relay(body([{ type: "reasoning-delta", delta: "secret" }, { type: "text-delta", delta: "Hello" }, { type: "data-function-call-request", data: { requestId: "r1", calls: [{ toolCallId: "c1", name: "listen", arguments: {} }] } }, { type: "finish" }]), (e) => got.push(e), meter);
  assert.deepEqual(got, [{ say: "Hello" }, { request: "r1", calls: [{ id: "c1", name: "listen", input: {} }] }]);
  assert.ok(meter.rupees > 0);
  await assert.rejects(relay(body([{ type: "text-delta", delta: "Hal" }]), () => {}, meter));
  await assert.rejects(relay(body([{ type: "error", errorText: "x" }]), () => {}, meter));
});
