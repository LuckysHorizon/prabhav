import { answer } from "../../../lib/connector.ts";
import { explain, readJson, Refused } from "../../../lib/http.ts";

export const maxDuration = 90;

/**
 * Prabhav as a connector for agents such as Cowork. It has no sign-in and no bot check, because its callers are servers.
 * It never sees a video, and what it may spend in a day is capped in lib/connector.ts.
 */
export async function POST(request: Request) {
  // A web page has no business here, and its visitor's browser shouldn't be used to reach it.
  if (request.headers.get("origin")) return Response.json({ error: "This address is for agents, not web pages." }, { status: 403 });
  const body = await readJson(request, 200_000) as { method?: unknown } | null;
  // Which step was asked for and by what kind of program, never the captions.
  console.log(JSON.stringify({ event: "connector call", method: String(body?.method).slice(0, 40), by: request.headers.get("user-agent")?.slice(0, 60) }));
  const reply = await answer(body, (error) => error instanceof Refused ? "Prabhav's connector has used its share for now. Try again later." : explain(error, "These captions couldn't be used.").message);
  return reply ? Response.json(reply, { headers: { "Cache-Control": "no-store" } }) : new Response(null, { status: 202 });
}
