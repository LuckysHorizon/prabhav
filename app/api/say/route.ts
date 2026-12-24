import { z } from "zod";
import { audio, explain, note, problem, readJson, sameSite } from "../../../lib/http.ts";
import { Meter } from "../../../lib/sarvam.ts";
import { isOurQuestion } from "../../../lib/talk.ts";
import { languageCodes } from "../../../lib/types.ts";
import { say } from "../../../lib/voice.ts";

export const maxDuration = 60;

const body = z.object({ ask: z.string().min(1).max(200), language: z.enum(languageCodes), signature: z.string().max(100) });

/** Reads one of our own questions aloud. */
export async function POST(request: Request) {
  if (!sameSite(request)) return problem("This request didn't come from Prabhav.", 403);
  const input = body.safeParse(await readJson(request));
  if (!input.success) return problem("This question can't be read aloud.", 400);
  try {
    if (!isOurQuestion(input.data)) return problem("Only Prabhav's own questions can be read aloud.", 403);
    const meter = new Meter();
    const sound = await say(input.data.ask, input.data.language, meter);
    note("say", meter);
    return audio(sound);
  } catch (error) {
    const { message, status } = explain(error);
    return problem(message, status);
  }
}
