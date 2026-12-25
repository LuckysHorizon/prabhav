// Runs the writing engine on real scenes: node --env-file=.env.local evals/writing.ts [scene ids]
import { mkdirSync, writeFileSync } from "node:fs";
import { Meter } from "../lib/sarvam.ts";
import type { SceneInput } from "../lib/types.ts";
import { writeTakes } from "../lib/writing.ts";

const scenes: Record<string, Partial<SceneInput> & Pick<SceneInput, "scene" | "language" | "speaker">> = {
  villains: { language: "te-IN", speaker: "man", scene: "ఒక action scene. Hero ఒక్కడే, villains ఇరవై మంది. Hero ఇప్పుడే villain తమ్ముడిని కొట్టాడు. Villain gang తో వచ్చి చుట్టుముట్టాడు. Hero భయపడడు. Audience కి goosebumps రావాలి." },
  mother: { language: "te-IN", speaker: "woman", scene: "A mother sees her son off at a village bus stand at 5 am. He is leaving for a job in Dubai and will not be back for three years. She has packed him pickle. She refuses to cry in front of him." },
  insult: { language: "te-IN", speaker: "man", scene: "Comedy scene. Raju borrowed 500 rupees from his friend six months ago and now asks for 1000 more, while wearing brand new shoes. The friend replies." },
  villain: { language: "hi-IN", speaker: "man", scene: "A villain walks into a crowded wedding uninvited. The bride's father, who betrayed him ten years ago, drops the sweets he is holding. The villain picks up one laddu and speaks." },
  telangana: { language: "te-IN", speaker: "man", place: "telangana", mood: "village", scene: "A village near Karimnagar. A moneylender comes to take an old farmer's last two bullocks in front of the whole village. The farmer's son has just come home from the city. He steps between the moneylender and the bullocks." },
  nellai: { language: "ta-IN", speaker: "woman", place: "nellai", mood: "family", scene: "Tirunelveli. A daughter comes home after ten years. Her father sits outside and says nothing. Her mother comes out with a plate of food and speaks to her." },
  mumbai: { language: "hi-IN", speaker: "man", place: "mumbai", mood: "mass", scene: "A tea seller in Dharavi. A local goon tells him to pay for protection by tonight. The tea seller keeps pouring the tea." },
  love: { language: "ta-IN", speaker: "woman", scene: "A shy college student has taken the same bus as a boy every day for two years without speaking. Today is his last day. The bus is about to reach his stop." },
  bengali: { language: "bn-IN", speaker: "woman", scene: "Kolkata. A daughter finds out that her father sold her late mother's harmonium to pay her college fees. He is pretending he lost it. She speaks to him." },
  marathi: { language: "mr-IN", speaker: "man", scene: "A drought-hit village near Latur. A water tanker owner says he will give water only to those who vote for him. An old farmer, holding an empty pot, answers." },
  gujarati: { language: "gu-IN", speaker: "man", scene: "Comedy. A shopkeeper in Surat finds his nephew giving a huge discount to a pretty customer. The nephew has worked there for one day." },
  kannada: { language: "kn-IN", speaker: "man", scene: "Mass action scene. The hero stands alone at the village gate at night. Twenty men with sickles stop in front of him. He is sitting and eating a guava." },
  malayalam: { language: "ml-IN", speaker: "man", scene: "A father who has worked in the Gulf for twenty years comes home. His son does not recognise him at the airport and asks if he needs a taxi." },
  punjabi: { language: "pa-IN", speaker: "woman", scene: "A grandmother's land is about to be sold by her sons. They bring her the papers to sign at breakfast. She folds the papers and wraps her paratha in them." },
  odia: { language: "od-IN", speaker: "woman", scene: "A cyclone is coming to a village near Puri. A fisherman wants to go back for his boat. His wife stands in the doorway." },
};

const ids = process.argv.slice(2);
const brief = Boolean(process.env.BRIEF);
const chosen = Object.entries(scenes).filter(([id]) => !ids.length || ids.includes(id));
const results = await Promise.all(chosen.map(async ([id, input]) => {
  const meter = new Meter();
  const start = Date.now();
  try {
    const r = await writeTakes({ place: "everyday", mood: "any", ...input, answers: [] }, meter);
    return { id, ...r, ms: Date.now() - start, rupees: meter.rupees, calls: meter.calls };
  } catch (e) {
    return { id, error: String(e), ms: Date.now() - start };
  }
}));
for (const r of results) {
  console.log(`\n=== ${r.id}  ${(r.ms / 1000).toFixed(1)}s`);
  if ("error" in r) { console.log(r.error); continue; }
  console.log(`Rs ${r.rupees.toFixed(3)}  ${r.calls.map((c) => `${c.name} ${c.ms}ms`).join(", ")}`);
  for (const t of r.takes) console.log(`* [${t.technique}] ${t.text}\n    ${t.meaning}\n    ${t.note} | ${t.beats.map((b) => `${b.emotion}/${b.sound}: ${b.acted}`).join(" > ")} | ${t.delivery}`);
  if (!brief) for (const { draft, total } of r.ranked.filter((x) => !r.takes.some((t) => t.text === x.draft.text))) console.log(`  - ${total.toFixed(2)} [${draft.technique}] ${draft.text}`);
  for (const x of r.rejected) console.log(`  x ${x.why}: ${x.text}`);
}
mkdirSync("evals/results", { recursive: true });
writeFileSync(`evals/results/${Date.now()}.json`, JSON.stringify(results, null, 2));
