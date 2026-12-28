import { audition } from "../../../lib/audition.ts";
import { enter, refuse } from "../../../lib/gate.ts";
import { sorry, note } from "../../../lib/http.ts";

export const maxDuration = 120;
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "revoice", 0.1);
    const pair = await audition(pass.meter, request.signal);
    note("audition", pass.meter);
    return Response.json(pair, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error);
  } finally { await pass?.done(); }
}
