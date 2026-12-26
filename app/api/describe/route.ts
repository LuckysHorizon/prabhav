import { describe, describeInput } from "../../../lib/describe.ts";
import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../lib/http.ts";

export const maxDuration = 120;

/** Writes what a video shows, from small stills made in the browser. The stills are not kept. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = describeInput.safeParse(await readJson(request, 3_000_000));
  if (!input.success) return problem("We couldn't read this video's pictures. Try again, or use a shorter video.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "describe");
    const { meter } = pass;
    const result = await describe(input.data, meter);
    note("describe", meter, { language: input.data.language, slots: input.data.slots.length, lines: result.lines.length, unsure: result.lines.filter((l) => !l.sure).length });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "This video couldn't be described. Try another one.");
  } finally {
    await pass?.done();
  }
}
