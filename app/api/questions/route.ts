import { explain, note, problem, readJson, sameSite } from "../../../lib/http.ts";
import { Meter } from "../../../lib/sarvam.ts";
import { wonder } from "../../../lib/talk.ts";
import { sceneInput } from "../../../lib/types.ts";

export const maxDuration = 60;

export async function POST(request: Request) {
  if (!sameSite(request)) return problem("This request didn't come from Prabhav.", 403);
  const input = sceneInput.safeParse(await readJson(request));
  if (!input.success) return problem("This scene couldn't be read.", 400);
  try {
    const meter = new Meter();
    const questions = await wonder(input.data, meter);
    note("questions", meter, { asked: questions.length });
    return Response.json({ questions }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const { message, status } = explain(error);
    return problem(message, status);
  }
}
