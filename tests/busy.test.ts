import assert from "node:assert/strict";
import { test } from "node:test";
import { chat, Meter, SarvamError } from "../lib/sarvam.ts";

const fast = "deepseekv4.1-flash-1017-interactive";
const ask = () => chat({ name: "t", model: fast, system: "", user: "", maxTokens: 10, meter: new Meter() });
/** Answers each model with a status, and lists who was asked. */
function sarvam(status: (model: string) => number) {
  const asked: string[] = [];
  globalThis.fetch = (async (_: unknown, init: RequestInit) => {
    const { model } = JSON.parse(String(init.body)), code = status(model);
    asked.push(model);
    return Response.json(code === 200 ? { choices: [{ message: { content: model } }], usage: { prompt_tokens: 1, completion_tokens: 1 } } : {}, { status: code });
  }) as typeof fetch;
  return asked;
}
process.env.SARVAM_API_KEY = "test";

test("a refusal that isn't about being busy never tries another model", async () => {
  const asked = sarvam(() => 400);
  await assert.rejects(ask, (e: SarvamError) => e.kind === "rejected");
  assert.deepEqual(asked, [fast]);
});

test("an overloaded model hands over at once, and is passed over for a while", async () => {
  const asked = sarvam((m) => m === fast ? 429 : 200);
  assert.equal(await ask(), "deepseekv4.1-flash-1017");
  assert.equal(await ask(), "deepseekv4.1-flash-1017");
  assert.deepEqual(asked, [fast, "deepseekv4.1-flash-1017", "deepseekv4.1-flash-1017"]);
});

test("when all of them are busy, that is what is reported", async () => {
  const asked = sarvam(() => 429);
  await assert.rejects(ask, (e: SarvamError) => e.kind === "busy" && e.status === 429);
  assert.equal(asked.at(-1), "deepseekv4.1-flash-1214");
});
