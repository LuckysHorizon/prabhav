import { agrees, invite, readTicket, uses } from "../../../lib/consent.ts";
import { hear } from "../../../lib/hear.ts";
import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readBody, sorry } from "../../../lib/http.ts";
import { sameVoice } from "../../../lib/same.ts";
import { passFor, seal } from "../../../lib/sign.ts";
import { store } from "../../../lib/store.ts";
import { languageCodes } from "../../../lib/types.ts";
import { rate, recorded } from "../../../lib/voice.ts";

export const maxDuration = 150;
/** A slow reader may need longer, but Sarvam copies a voice from 15 seconds at most, so the pass is for the start of it. */
const sample = 14;

/** The words an actor reads to lend their voice. */
export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams;
  const language = languageCodes.find((l) => l === asked.get("language")), use = uses.find((u) => u === asked.get("use")) ?? "scene";
  if (!language) return problem("Choose a language first.", 400);
  try {
    return Response.json(invite(language, use), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error);
  }
}

/**
 * Listens for the actor's permission. Without it, this recording can never be used as a voice.
 * A form can also carry a clip from a video. That clip gets the pass instead, once it is found to be the same person.
 */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const type = request.headers.get("content-type") ?? "";
  let file = await readBody(request, 2_200_000), film: Buffer | null = null;
  const both = type.startsWith("multipart/form-data");
  if (both) {
    try {
      const form = await new Response(new Uint8Array(file ?? []), { headers: { "Content-Type": type } }).formData();
      const [permission, clip] = await Promise.all(["permission", "clip"].map(async (name) => { const part = form.get(name); return part instanceof Blob ? Buffer.from(await part.arrayBuffer()) : null; }));
      file = permission;
      film = recorded(clip, rate, 5, 15);
    } catch { film = null; }
    if (!film) return problem("Pick 5 to 15 seconds of the video where only you are talking.", 400);
  }
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    const ticket = request.headers.get("x-ticket") ?? "";
    const asked = readTicket(ticket);
    if (!asked) return problem("These words have expired. Start again to get new ones.", 400);
    const longest = asked.use === "video" ? 25 : 15, clip = recorded(file, rate, 5, longest);
    if (!clip) return problem(`The recording needs to be 5 to ${longest} seconds long. Try once more.`, 400);
    if (film && asked.use !== "video") return problem("These words are for something else. Start again to get new ones.", 400);
    pass = await enter(request, film ? "same" : "voice");
    const { meter } = pass;
    const words = await hear(clip, rate, meter, asked.language);
    const agreed = agrees(words, asked);
    note("voice", meter, { agreed });
    if (!agreed) return problem("We couldn't hear the whole passage. Read every word, somewhere quiet, and try once more.", 422);
    if (film) {
      const found = await sameVoice(clip, film, meter);
      note("same", meter, { found });
      if (found === "other") return problem("That doesn't sound like one person. Pick a part where only you are talking, or read a sample instead. Nobody else's voice can be copied here.", 422);
      if (found === "unsure") return problem("We couldn't be sure it's you in the video. Pick another part, or read a sample instead.", 422);
    }
    // Each set of words lends a voice once.
    if (!await store().claim(`ticket:${seal("ticket", ticket)}`, 660)) return problem("These words were already used. Start again to get new ones.", 400);
    return Response.json({ pass: passFor(film ?? clip.subarray(0, sample * rate * 2), asked.use) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "That recording couldn't be used. Try once more.");
  } finally {
    await pass?.done();
  }
}
