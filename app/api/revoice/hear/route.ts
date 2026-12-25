import { hearWords } from "../../../../lib/hear.ts";
import { enter, refuse } from "../../../../lib/gate.ts";
import { note, problem, readBody, sorry } from "../../../../lib/http.ts";
import { heardCodes, longest, namesIn, toLines } from "../../../../lib/revoice.ts";
import { recorded } from "../../../../lib/voice.ts";

export const maxDuration = 60;

const hz = 16000;

/** What is said in a video, sentence by sentence, with times. Only its sound is sent, and it is not kept. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const sound = recorded(await readBody(request, 4_000_000), hz, 0.4, longest + 1);
  if (!sound) return problem(`That sound couldn't be used. Videos can be up to ${longest} seconds.`, 400);
  const language = heardCodes.find((code) => code === new URL(request.url).searchParams.get("language"));
  const names = namesIn(request.headers.get("X-Names"));
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "listen");
    const { meter } = pass;
    const heard = await hearWords(sound, hz, meter, language, names);
    const lines = toLines(heard.words);
    note("hear", meter, { language: heard.language, lines: lines.length });
    if (!lines.length) return problem("We couldn't hear any words in this video. Type what it should say instead.", 422);
    return Response.json({ language: heardCodes.find((code) => code === heard.language) ?? null, lines, words: heard.words }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "That sound couldn't be used. Try again, or type the words instead.");
  } finally {
    await pass?.done();
  }
}
