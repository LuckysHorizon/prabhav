import assert from "node:assert/strict";
import { test } from "node:test";

process.env.SESSION_SECRET = "test-only-secret-that-is-long-enough-to-pass";
const { admit, caps, network } = await import("../lib/limits.ts");
const { memory, redis, store } = await import("../lib/store.ts");
const { inTurn } = await import("../lib/turns.ts");
const { Refused, sorry } = await import("../lib/http.ts");

const at = Date.parse("2026-12-26T12:00:00+05:30");
const person = (n: number, judge = false) => ({ device: `d${n}`, network: `n${n}`, judge });
const refused = (words: RegExp) => (e: unknown) => e instanceof Refused && words.test(e.message);

test("one device is stopped at its daily share, and others are not", async () => {
  const s = memory(() => at);
  let spent = 0;
  await assert.rejects(async () => {
    for (let i = 0; i < 100; i++) {
      // A minute apart, so the pace limit isn't what stops them.
      const done = await admit(s, "takes", person(1), 0, at + i * 60_000);
      await done(0.45);
      spent += 0.45;
    }
  }, refused(/your|You've/));
  assert.ok(spent > 11 && spent <= caps().device);
  await admit(s, "takes", person(2), 0, at);
});

test("many requests at the same moment can't pass the total budget", async () => {
  const s = memory(() => at);
  const tries = await Promise.allSettled(Array.from({ length: 2000 }, (_, i) => admit(s, "speak", person(i), 0, at)));
  const allowed = tries.filter((t) => t.status === "fulfilled").length;
  assert.ok(allowed * 0.3 <= caps().total && allowed * 0.3 > caps().total - 0.31);
  const last = tries.find((t) => t.status === "rejected") as PromiseRejectedResult;
  assert.match(last.reason.message, /^Rate limit hit\./);
  assert.equal(sorry(last.reason).status, 429);
});

test("the real cost replaces the reserved one, once", async () => {
  const s = memory(() => at);
  const done = await admit(s, "scan", person(1), 2.5, at);
  await done(0.6);
  await done(0);
  const day = Math.floor((at + 5.5 * 3600_000) / 86400_000);
  assert.deepEqual(await s.add([{ key: `rupees:total`, by: 0, seconds: 9 }, { key: `rupees:device:d1:${day}`, by: 0, seconds: 9 }]), [600, 600]);
});

test("limits open again at midnight in India", async () => {
  const s = memory(() => at);
  const late = Date.parse("2026-12-26T23:59:00+05:30");
  await assert.rejects(async () => { for (let i = 0; i < 100; i++) await admit(s, "scan", person(1), 0, late - i * 60_000); });
  await admit(s, "scan", person(1), 0, late + 60_000);
});

test("the budget is 500 rupees in all: it holds for judges, never resets, and opens when raised", async () => {
  assert.equal(caps().total, 500);
  const s = memory(() => at);
  // Judges skip the daily share for each device, so one can reach the total.
  const done = await admit(s, "takes", person(1, true), 499, at);
  await done(499.8);
  const later = at + 3 * 24 * 60 * 60_000;
  for (const who of [person(1, true), person(2)]) await assert.rejects(admit(s, "takes", who, 0, later), refused(/^Rate limit hit\. .*whole budget/));
  process.env.TOTAL_BUDGET_INR = "650";
  try {
    await admit(s, "takes", person(2), 0, later);
  } finally {
    delete process.env.TOTAL_BUDGET_INR;
  }
});

test("with the spending limits off, nobody runs out, spending is still counted, and the connector keeps its share", async () => {
  const s = memory(() => at);
  process.env.SPENDING_LIMITS = "off";
  try {
    for (let i = 0; i < 1500; i++) await (await admit(s, "takes", person(1), 0, at + i * 60_000))(0.45);
    assert.equal((await s.add([{ key: "rupees:total", by: 0, seconds: 9 }]))[0], 675_000);
    const app = { device: "connector", network: "connector", judge: false };
    await assert.rejects(async () => { for (let i = 0; i < 200; i++) await admit(s, "connector", app, 0, at + i * 60_000); }, refused(/today's share/));
  } finally {
    delete process.env.SPENDING_LIMITS;
  }
  assert.equal(caps().total, 500);
  assert.equal(caps().device, 12);
});

test("floods are slowed, and the writing model is shared out", async () => {
  const s = memory(() => at);
  await assert.rejects(async () => { for (let i = 0; i < 61; i++) await admit(s, "questions", person(1), 0, at); }, refused(/at once/));
  await assert.rejects(async () => { for (let i = 2; i < 40; i++) await admit(s, "takes", person(i), 0, at); }, refused(/Many writers/));
  // Listening to lines doesn't use the writing model.
  await admit(s, "speak", person(50), 0, at);
});

test("addresses are grouped the way homes and offices share them", () => {
  assert.equal(network("203.0.113.9"), "203.0.113.9");
  assert.equal(network("::ffff:203.0.113.9"), "203.0.113.9");
  assert.equal(network("2001:db8:1:2:aaaa::1"), network("2001:0DB8:1:2:bbbb:0:0:9"));
  assert.notEqual(network("2001:db8:1:2::1"), network("2001:db8:1:3::1"));
  assert.equal(network("2001:db8::1"), "2001:db8:0:0");
});

test("only four recordings are made at once, and a place is given back after a failure", async () => {
  const s = memory();
  let now = 0, most = 0;
  const work = async () => { most = Math.max(most, ++now); await new Promise((r) => setTimeout(r, 30)); now--; };
  await Promise.all(Array.from({ length: 9 }, () => inTurn(work, s)));
  assert.equal(most, 4);
  for (let i = 0; i < 5; i++) await assert.rejects(inTurn(async () => { throw new Error("x"); }, s), /x/);
  const hold = Array.from({ length: 4 }, () => inTurn(() => new Promise((r) => setTimeout(r, 500)), s));
  await new Promise((r) => setTimeout(r, 50));
  await assert.rejects(inTurn(async () => {}, s, 50), /busy/);
  await Promise.all(hold);
});

test("the public site refuses paid work without its counters", async () => {
  process.env.VERCEL = "1";
  try {
    assert.throws(() => store(), /setup/);
    process.env.KV_REST_API_URL = "http://127.0.0.1:9";
    process.env.KV_REST_API_TOKEN = "x";
    await assert.rejects(admit(redis(), "takes", person(1), 0, at), /setup/);
  } finally {
    delete process.env.VERCEL; delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN;
  }
});

test("a refusal says when to come back", async () => {
  const reply = sorry(new Refused("Later.", 60));
  assert.equal(reply.status, 429);
  assert.equal(reply.headers.get("retry-after"), "60");
  assert.deepEqual(await reply.json(), { error: "Later." });
});
