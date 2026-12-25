import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../lib/http.ts";
import { findMoments, request as shape } from "../../../lib/moments.ts";

export const maxDuration = 60;

/** Picks the parts of a long video that work as Shorts, from its words alone. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = shape.safeParse(await readJson(request, 400_000));
  if (!input.success) return problem("Those words can't be used. Choose a shorter part of the video.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "moments");
    const { meter } = pass;
    const moments = await findMoments(input.data.lines, meter);
    note("moments", meter, { lines: input.data.lines.length, moments: moments.length });
    if (!moments.length) return problem("Nothing in this part stands on its own for 15 seconds or more. Try another part of the video.", 422);
    return Response.json({ moments }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "We couldn't pick the moments. What was heard is kept, so you can try again.");
  } finally {
    await pass?.done();
  }
}
