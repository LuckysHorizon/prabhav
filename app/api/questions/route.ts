import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../lib/http.ts";
import { wonder } from "../../../lib/talk.ts";
import { sceneInput } from "../../../lib/types.ts";

export const maxDuration = 60;

export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = sceneInput.safeParse(await readJson(request));
  if (!input.success) return problem("This scene couldn't be read.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "questions");
    const { meter } = pass;
    const { questions, reading } = await wonder(input.data, meter);
    note("questions", meter, { asked: questions.length });
    return Response.json({ questions, reading }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error);
  } finally {
    await pass?.done();
  }
}
