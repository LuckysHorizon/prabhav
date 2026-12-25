import { randomUUID } from "node:crypto";
import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../lib/http.ts";
import { callRupees, callSeconds, canRehearse, openLine, openScene, request as shape } from "../../../lib/rehearse.ts";
import { languages } from "../../../lib/types.ts";

export const maxDuration = 60;

/** Sets the scene and opens one call to the scene partner. The voices go straight between the browser and Sarvam. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  if (!canRehearse()) return problem("Rehearsals aren't connected to Sarvam yet. Please try again later.", 503);
  const input = shape.safeParse(await readJson(request));
  if (!input.success) return problem("Describe the scene in a sentence or two, and say who you both play.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "rehearse");
    const { meter } = pass;
    const start = await openScene(input.data, meter);
    // A new random name for every call, so calls can't be tied to a person.
    const url = await openLine(randomUUID());
    // The call happens away from this server, so its whole length is counted now.
    meter.add("call", 0, callRupees);
    note("rehearse", meter, { language: input.data.language });
    return Response.json({ ...start, url, seconds: callSeconds, speaks: languages[input.data.language].name }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "This scene couldn't be used. Try describing it in different words.");
  } finally {
    await pass?.done();
  }
}
