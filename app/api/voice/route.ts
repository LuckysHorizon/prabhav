import { agrees, invite, readTicket } from "../../../lib/consent.ts";
import { hear } from "../../../lib/hear.ts";
import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readBody, sorry } from "../../../lib/http.ts";
import { passFor, seal } from "../../../lib/sign.ts";
import { store } from "../../../lib/store.ts";
import { languageCodes } from "../../../lib/types.ts";
import { rate, recorded } from "../../../lib/voice.ts";

export const maxDuration = 60;

/** The words an actor reads to lend their voice. */
export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get("language");
  const language = languageCodes.find((l) => l === asked);
  if (!language) return problem("Choose a language first.", 400);
  try {
    return Response.json(invite(language), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error);
  }
}

/** Listens for the actor's permission. Without it, this recording can never be used as a voice. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const file = await readBody(request, 1_000_000);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    const ticket = request.headers.get("x-ticket") ?? "";
    const asked = readTicket(ticket);
    if (!asked) return problem("These words have expired. Start again to get new ones.", 400);
    const clip = recorded(file, rate, 5, 15);
    if (!clip) return problem("The recording needs to be 5 to 15 seconds long. Try once more.", 400);
    pass = await enter(request, "voice");
    const { meter } = pass;
    const words = await hear(clip, rate, meter, asked.language);
    const agreed = agrees(words, asked);
    note("voice", meter, { agreed });
    if (!agreed) return problem("We couldn't hear the whole passage. Read every word, somewhere quiet, and try once more.", 422);
    // Each set of words lends a voice once.
    if (!await store().claim(`ticket:${seal("ticket", ticket)}`, 660)) return problem("These words were already used. Start again to get new ones.", 400);
    return Response.json({ pass: passFor(clip) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "That recording couldn't be used. Try once more.");
  } finally {
    await pass?.done();
  }
}
