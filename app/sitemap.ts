import { site, skills } from "../lib/skills.ts";
import { places } from "./places.ts";

export default () => ["", ...places.map((p) => p.id), "lab", "agents", "skills", ...skills().map((s) => `skills/${s.name}`)].map((path) => ({ url: `${site}/${path}` }));
