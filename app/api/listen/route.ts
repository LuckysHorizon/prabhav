import { dictate } from "../../../lib/dictate.ts";
import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readBody, sorry } from "../../../lib/http.ts";
import { namesIn } from "../../../lib/revoice.ts";
import { recorded } from "../../../lib/voice.ts";

export const maxDuration = 60;

const hz = 16000;

/** Turns up to two minutes of speech into the text the speaker meant. The recording is not kept. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const sound = recorded(await readBody(request, 4_000_000), hz, 0.4, 122);
  if (!sound) return problem("That recording couldn't be used. Speak for up to two minutes and try again.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "listen");
    const { meter } = pass;
    const { text, heard } = await dictate(sound, hz, meter, { names: namesIn(request.headers.get("x-names")), script: request.headers.get("x-script") === "1" });
    note("listen", meter);
    if (!text) return problem("We couldn't hear any words. Move closer to the microphone and try again.", 422);
    return Response.json({ text: text.slice(0, 4000), heard: heard.slice(0, 4000) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "That recording couldn't be used. Try again, or type it instead.");
  } finally {
    await pass?.done();
  }
}
