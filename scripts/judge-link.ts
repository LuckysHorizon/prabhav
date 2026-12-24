import { seal } from "../lib/sign.ts";

// Run: pnpm judge-link https://your-site 14
const [site = "http://localhost:3000", days = "14"] = process.argv.slice(2);
const until = Date.now() + Number(days) * 24 * 60 * 60_000;
console.log(`${site}/judges/${until}.${seal("judge", until)}`);
