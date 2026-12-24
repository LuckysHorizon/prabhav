import { hear } from "../../../lib/hear.ts";
import { explain, note, problem, readBody, sameSite } from "../../../lib/http.ts";
import { Meter } from "../../../lib/sarvam.ts";
import { recorded } from "../../../lib/voice.ts";

export const maxDuration = 60;

const hz = 16000;

/** Turns up to two minutes of speech into text. The recording is not kept. */
export async function POST(request: Request) {
  if (!sameSite(request)) return problem("This request didn't come from Prabhav.", 403);
  const sound = recorded(await readBody(request, 4_000_000), hz, 0.4, 122);
  if (!sound) return problem("That recording couldn't be used. Speak for up to two minutes and try again.", 400);
  try {
    const meter = new Meter();
    const text = await hear(sound, hz, meter);
    note("listen", meter);
    if (!text) return problem("We couldn't hear any words. Move closer to the microphone and try again.", 422);
    return Response.json({ text: text.slice(0, 4000) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const { message, status } = explain(error, "That recording couldn't be used. Try again, or type it instead.");
    return problem(message, status);
  }
}
