import { enter, refuse } from "../../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../../lib/http.ts";
import { rewrite } from "../../../../lib/recast.ts";
import { wordsInput } from "../../../../lib/revoice.ts";

export const maxDuration = 90;

/** The words for the new voice, in the language that was asked for. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = wordsInput.safeParse(await readJson(request, 60_000));
  if (!input.success) return problem("These words can't be used. Keep each line under 300 letters.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "words");
    const { meter } = pass;
    const lines = await rewrite(input.data, meter);
    note("words", meter, { from: input.data.from, to: input.data.to, lines: lines.length });
    return Response.json({ lines }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "These words couldn't be used. Try changing them.");
  } finally {
    await pass?.done();
  }
}
