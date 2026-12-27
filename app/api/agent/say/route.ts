import { enter, refuse } from "../../../../lib/gate.ts";
import { audio, note, problem, readJson, sorry } from "../../../../lib/http.ts";
import { isOurLine, lineInput } from "../../../../lib/pilot.ts";
import { say } from "../../../../lib/voice.ts";

export const maxDuration = 60;

/** Reads one of the voice agent's own replies aloud. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = lineInput.safeParse(await readJson(request));
  if (!input.success) return problem("This can't be read aloud.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    if (!isOurLine(input.data)) return problem("Only Prabhav's own replies can be read aloud.", 403);
    pass = await enter(request, "reply");
    const { meter } = pass;
    const sound = await say(input.data.say, input.data.language, meter);
    note("reply", meter);
    return audio(sound);
  } catch (error) {
    return sorry(error);
  } finally {
    await pass?.done();
  }
}
