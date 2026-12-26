import { accessInput, type AccessEvent } from "../../../lib/access.ts";
import { halt, step } from "../../../lib/agents.ts";
import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry, stream } from "../../../lib/http.ts";

export const maxDuration = 120;

/** One step of the access agent. It gets words and numbers from the browser, never the video. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const read = accessInput.safeParse(await readJson(request, 120_000));
  if (!read.success) return problem("That request couldn't be used. Say it in one or two sentences.", 400);
  const input = read.data;
  try {
    if (input.do === "stop" || input.do === "end") {
      await halt(input.session, input.do === "end");
      return new Response(null, { status: 204 });
    }
    const { meter, done } = await enter(request, "access");
    return stream<AccessEvent>(async (send) => {
      await step(input, send, meter);
      note("access", meter, { step: input.do });
    }, done);
  } catch (error) {
    return sorry(error, "This check has ended. Start it again.");
  }
}
