import { groups, skills } from "../../lib/skills.ts";
import type { Card } from "./copy.tsx";

/** What a skill is for, without the part that tells an agent when to use it. */
export const gist = (description: string) => description.split(/(?<=\.) (?=Use )/)[0];
export const cards = (): Card[] => skills().map((s) => ({ name: s.name, what: gist(s.description), group: s.group, words: `${s.name} ${s.description}`.toLowerCase() }));
export { groups };
