// Writes the parts of the skills library that come from our own code, and the list in skills/README.md.
// node scripts/skills.ts
import { writeFileSync } from "node:fs";
import { generated } from "../lib/skill-parts.ts";

for (const [path, text] of Object.entries(generated())) { writeFileSync(path, text); console.log(path); }
