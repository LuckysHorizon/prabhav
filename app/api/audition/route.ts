import { audition } from "../../../lib/audition.ts";
import { enter, refuse } from "../../../lib/gate.ts";
import { languageCodes } from "../../../lib/types.ts";
import { problem, sorry, note } from "../../../lib/http.ts";

export const maxDuration = 120;
export async function POST(request: Request) {
  const code = new URL(request.url).searchParams.get("language") ?? "te-IN";
  const language = languageCodes.find(value => value === code);
  if (!language) return problem("Choose a supported Voice Lab language.", 400);
  const stop = await refuse(request);
  if (stop) return stop;
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "revoice", 0.3);
    const pair = await audition(pass.meter, request.signal, language);
    note("audition", pass.meter, { language });
    return Response.json(pair, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error);
  } finally { await pass?.done(); }
}
