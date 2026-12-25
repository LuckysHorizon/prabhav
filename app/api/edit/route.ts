import { plan, request as shape } from "../../../lib/agent.ts";
import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../lib/http.ts";

export const maxDuration = 60;

/** Turns a request in plain words into editing steps. It gets a list of the clips and their words, never the video. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = shape.safeParse(await readJson(request, 300_000));
  if (!input.success) return problem("That request can't be used. Keep it under 1,000 letters.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "edit");
    const { meter } = pass;
    const reply = await plan(input.data, meter);
    note("edit", meter, { steps: reply.steps.map((s) => s.do).join(",") });
    return Response.json(reply, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "The agent couldn't work that out. Try saying it another way.");
  } finally {
    await pass?.done();
  }
}
