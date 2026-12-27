import { places, placesIn } from "./places.ts";
import { groups, repo, site, skills } from "./skills.ts";
import { languageCodes, languages } from "./types.ts";
import { mannerOf, previewOf, voices } from "./voices.ts";

/** The files in skills/ that are made from our code, so a voice or a word is only ever changed in one place. */
export function generated(): Record<string, string> {
  const cast = languageCodes.map((code) => [
    `## ${languages[code].name}, \`${code}\``, "", "| ID | Voice of | Home | Manner | Listen |", "|---|---|---|---|---|",
    ...(["woman", "man"] as const).flatMap((who) => voices[code][who].map((v, i) => `| \`${v.id}\`${i ? "" : " (our first choice)"} | A ${who} | ${v.home} | ${mannerOf(v)} | [Preview](${site}${previewOf(code, v.id)}) |`)),
  ].join("\n")).join("\n\n");
  const regions = languageCodes.filter((code) => placesIn[code].length).map((code) => [
    `## ${languages[code].name}`,
    ...placesIn[code].map((id) => { const { name, pairs, feel, towns } = places[id]; return `### ${name}\n\n${feel}\n\nTowns that point here: ${towns.filter((t) => /^[a-z ]+$/.test(t)).join(", ")}\n\n${pairs.map(([a, b]) => `${a} → ${b}`).join("; ")}`; }),
  ].join("\n\n")).join("\n\n");
  return {
    "skills/choose-indian-voice/references/voices.md": `# Voices for each language\n\nThe voices Prabhav offers. Each one recorded its preview with Sarvam's latest TTS model in December 2026. The first in each group is where we start. Each preview is an AI voice saying a happy line, then an angry one.\n\nIDs change. If one is refused, get the live list as the skill describes.\n\n${cast}\n`,
    "skills/write-indian-dialects/references/pairs.md": `# Everyday and local forms\n\nEach pair is "everyday → local". They are a place to start, and don't replace someone who grew up there.\n\n${regions}\n`,
    "skills/README.md": `# Prabhav skills library\n\n${skills().length} skills that teach an AI agent to work well with Indian languages, voices and video, mostly with [Sarvam](https://www.sarvam.ai). They use the open [Agent Skills](https://agentskills.io) format, so they work in any agent that supports it.\n\n\`\`\`bash\nnpx skills add ${repo}\n\`\`\`\n\nFor one skill, add \`--skill direct-emotion\`. You can also copy a folder into your agent's skills folder, or [read them on the site](${site}/skills).\n\nFor complete SDK code, use [Sarvam's official skills](https://github.com/sarvamai/skills). These build on them: they hold what we learned while making Prabhav, and aren't an official Sarvam product.\n\n${groups.map((g) => `## ${g}\n\n${skills().filter((s) => s.group === g).map((s) => `- [${s.name}](${s.name}/SKILL.md): ${s.description.split(/(?<=\.) (?=Use )/)[0]}`).join("\n")}`).join("\n\n")}\n`,
  };
}
