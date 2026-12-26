import { agentName, publish } from "../lib/agents.ts";

/** Puts the access agent on Sarvam. Run it after changing lib/access.ts: node --env-file=.env.local scripts/access-agent.ts [--tidy] */
const tidy = process.argv.includes("--tidy"), { made, old } = await publish(tidy);
console.log(`${agentName} ${made ? "is live now" : "was already live"}. ${old} older ${old === 1 ? "version" : "versions"} ${tidy ? "deleted" : "kept"}.`);
