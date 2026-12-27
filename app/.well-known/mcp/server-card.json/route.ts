import { about } from "../../../../lib/connector.ts";
import { site } from "../../../../lib/skills.ts";

export const dynamic = "force-static";

/** Says what our connector is and where. The format is still a draft. */
export const GET = () => Response.json({
  $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
  name: "app.vercel.prabhav-studio/prabhav", version: about.version, title: about.title, description: "Captions, Indian voices and video tools for agents.",
  websiteUrl: `${site}/agents`, icons: [{ src: `${site}/icon.svg` }], remotes: [{ type: "streamable-http", url: `${site}/api/mcp` }],
}, { headers: { "Access-Control-Allow-Origin": "*" } });
