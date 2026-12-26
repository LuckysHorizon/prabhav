import { lookAt, lookInput } from "../../../../lib/describe.ts";
import { enter, refuse } from "../../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../../lib/http.ts";

export const maxDuration = 60;

/** Answers one question about one moment of a video. The stills are not kept. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = lookInput.safeParse(await readJson(request, 2_200_000));
  if (!input.success) return problem("Write a question of up to 300 letters.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "look");
    const { meter } = pass;
    const answer = await lookAt(input.data, meter);
    note("look", meter, { language: input.data.language });
    return Response.json({ answer }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "That question couldn't be answered. Ask it in different words.");
  } finally {
    await pass?.done();
  }
}
