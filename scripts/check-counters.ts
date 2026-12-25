import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { admit, caps } from "../lib/limits.ts";
import { redis } from "../lib/store.ts";
import { inTurn } from "../lib/turns.ts";

// Checks the limits against the real Redis database. It uses its own key names, so real counts are untouched.
// Run: node --env-file=<file with KV_REST_API_URL and KV_REST_API_TOKEN> scripts/check-counters.ts
const real = redis(`check:${randomUUID()}:`);
// Every key here disappears after two minutes.
const s = { ...real, add: (c: Parameters<typeof real.add>[0]) => real.add(c.map((x) => ({ ...x, seconds: 120 }))) };
const who = (n: number) => ({ device: `d${n}`, network: `n${n}`, judge: false });

const start = Date.now();
const settle = await admit(s, "scan", who(0), 2.5);
await settle(0.6);
console.log("one reservation and its settlement:", Date.now() - start, "ms");

const tries = await Promise.allSettled(Array.from({ length: 600 }, (_, i) => admit(s, "speak", who(i + 1))));
const allowed = tries.filter((t) => t.status === "fulfilled").length;
const reasons = new Set(tries.flatMap((t) => t.status === "rejected" ? [t.reason.message] : []));
console.log("600 at once:", allowed, "allowed;", [...reasons]);
assert.ok(allowed > 0 && allowed * 0.3 + 0.6 <= caps().total);
assert.ok([...reasons].every((r) => /Rate limit hit/.test(r)));

let now = 0, most = 0;
await Promise.all(Array.from({ length: 9 }, () => inTurn(async () => {
  most = Math.max(most, ++now); await new Promise((r) => setTimeout(r, 300)); now--;
}, s)));
assert.equal(most, 4);
console.log("recordings at once:", most);

const once = await Promise.all(Array.from({ length: 5 }, () => s.claim("ticket", 60)));
assert.equal(once.filter(Boolean).length, 1);
console.log("a ticket used five times at once worked", once.filter(Boolean).length, "time");
