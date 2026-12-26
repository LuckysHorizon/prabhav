import { hearWords } from "../../../../lib/hear.ts";
import { enter, refuse } from "../../../../lib/gate.ts";
import { note, problem, readBody, sorry } from "../../../../lib/http.ts";
import { heardCodes, longest, namesIn, shareOut, toLines } from "../../../../lib/revoice.ts";
import { byPitch } from "../../../../lib/pitch.ts";
import { separate } from "../../../../lib/same.ts";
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
  const two = new URL(request.url).searchParams.get("people") === "2";
  const names = namesIn(request.headers.get("X-Names"));
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "listen", two ? 0.9 : 0);
    const { meter } = pass;
    // Speaker separation waits in a queue, which can be long. After a few seconds, how high each line is spoken decides instead.
    const [heard, turns] = await Promise.all([hearWords(sound, hz, meter, language, names), two ? separate(sound, hz, meter, 12_000).catch(() => null) : null]);
    const told = turns ?? (two ? byPitch(sound, hz, toLines(heard.words)) : null), shared = told && shareOut(heard.words, told), lines = toLines(shared ?? heard.words);
    note("hear", meter, { language: heard.language, lines: lines.length, people: shared ? 2 : 1, ...two ? { by: turns ? "speech" : "pitch" } : {} });
    if (!lines.length) return problem("We couldn't hear any words in this video. Type what it should say instead.", 422);
    return Response.json({ language: heardCodes.find((code) => code === heard.language) ?? null, lines, words: heard.words, people: shared ? 2 : 1 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "That sound couldn't be used. Try again, or type the words instead.");
  } finally {
    await pass?.done();
  }
}
