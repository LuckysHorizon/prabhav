import { listed } from "../../lib/connector.ts";
import { site, skills } from "../../lib/skills.ts";
import { places } from "../places.ts";

export const dynamic = "force-static";

/** A short guide to this site for language models. */
export const GET = () => new Response(`# Prabhav

> A free studio for Indian creators: edit videos, make Shorts, re-voice them in 11 languages, caption them in 23, describe them for people who can't see, and hear film dialogue performed. Built on Sarvam. An independent project, not a Sarvam product.

Videos stay on the person's device, so an agent can't upload one. Call the tools below for text, and give people a link to a tool for their video.

## For agents

- [Connector (MCP)](${site}/api/mcp): Streamable HTTP, no sign-in. Send POST requests
- [How to connect](${site}/agents)
- [Skills index](${site}/.well-known/agent-skills/index.json)
${listed.map((t) => `- \`${t.name}\`: ${t.description.split(/(?<=\.) /)[0]}`).join("\n")}

## Tools for people

${places.map((p) => `- [${p.name}](${site}/${p.id}): ${p.what}`).join("\n")}

## Skills

${skills().map((s) => `- [${s.name}](${site}/skills/${s.name}): ${s.description.split(/(?<=\.) (?=Use )/)[0]}`).join("\n")}
`, { headers: { "Content-Type": "text/plain; charset=utf-8", "Access-Control-Allow-Origin": "*" } });
