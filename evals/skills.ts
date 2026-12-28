// Does an agent pick the right skill? It sees only names and descriptions, as real agents do, and each request is asked several times.
// node --env-file=.env.local evals/skills.ts [times]
import { readFileSync } from "node:fs";
import { z } from "zod";
import { ask, Meter } from "../lib/sarvam.ts";
import { skills } from "../lib/skills.ts";

const asks = JSON.parse(readFileSync(new URL("./skills.json", import.meta.url), "utf8")) as [string, string[]][], times = Number(process.argv[2] ?? 3), meter = new Meter();
const system = `You are an agent with these skills. Before a task you may load the one skill that helps most, judging only by its description.\n\n${skills().map((s) => `- ${s.name}: ${s.description}`).join("\n")}\n\nReply with JSON: {"skill":"name"}. Use "none" when no skill fits the task.`;
const jobs = asks.flatMap(([user, want]) => Array.from({ length: times }, () => ({ user, want }))), wrong = new Map<string, string[]>();
let right = 0, n = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (n < jobs.length) {
    const { user, want } = jobs[n++];
    const { skill } = await ask({ name: "skill", model: "deepseekv4.1-flash-1017-interactive", system, user, shape: z.object({ skill: z.string() }), maxTokens: 40, temperature: 0.3, meter });
    if (want.includes(skill)) right++; else wrong.set(user, [...wrong.get(user) ?? [], skill]);
  }
}));
console.log(`${right} of ${jobs.length} right, Rs ${meter.rupees.toFixed(2)}`);
for (const [user, got] of wrong) console.log(`- ${user}\n    wanted ${asks.find((a) => a[0] === user)![1].join(" or ")}, got ${got.join(", ")}`);
