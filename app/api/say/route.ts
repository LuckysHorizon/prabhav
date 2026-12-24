import { z } from "zod";
import { enter, refuse } from "../../../lib/gate.ts";
import { audio, note, problem, readJson, sorry } from "../../../lib/http.ts";
import { isOurQuestion } from "../../../lib/talk.ts";
import { languageCodes } from "../../../lib/types.ts";
import { say } from "../../../lib/voice.ts";

export const maxDuration = 60;

const body = z.object({ ask: z.string().min(1).max(200), language: z.enum(languageCodes), signature: z.string().max(100) });

/** Reads one of our own questions aloud. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = body.safeParse(await readJson(request));
  if (!input.success) return problem("This question can't be read aloud.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    if (!isOurQuestion(input.data)) return problem("Only Prabhav's own questions can be read aloud.", 403);
    pass = await enter(request, "say");
    const { meter } = pass;
    const sound = await say(input.data.ask, input.data.language, meter);
    note("say", meter);
    return audio(sound);
  } catch (error) {
    return sorry(error);
  } finally {
    await pass?.done();
  }
}
