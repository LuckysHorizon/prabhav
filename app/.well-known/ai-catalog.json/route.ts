import { site } from "../../../lib/skills.ts";

export const dynamic = "force-static";
const host = new URL(site).host;

/** One list of everything here that an agent can use. The format is still a draft. */
export const GET = () => Response.json({
  specVersion: "1.0", host: { displayName: "Prabhav", identifier: host, documentationUrl: `${site}/agents` },
  entries: [
    { identifier: `urn:air:${host}:studio:mcp`, displayName: "Prabhav", type: "application/mcp-server-card+json", url: `${site}/.well-known/mcp/server-card.json`, description: "Check, mend and translate captions, choose Indian voices, direct a line, and open Prabhav's video tools.", tags: ["captions", "subtitles", "indian-languages", "voice", "video", "accessibility", "mcp-server"] },
    { identifier: `urn:air:${host}:skills:index`, displayName: "Prabhav skills library", type: "application/json", url: `${site}/.well-known/agent-skills/index.json`, description: "Skills for working with Indian languages, voices and video, mostly with Sarvam.", tags: ["skills", "sarvam", "text-to-speech", "indian-languages"] },
  ],
}, { headers: { "Access-Control-Allow-Origin": "*" } });
