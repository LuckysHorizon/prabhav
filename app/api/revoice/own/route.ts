import { z } from "zod";
import { enter, refuse } from "../../../../lib/gate.ts";
import { audio, note, problem, readBody, sorry } from "../../../../lib/http.ts";
import { speakable, speakAs } from "../../../../lib/recast.ts";
import { ownInput } from "../../../../lib/revoice.ts";
import { passFits } from "../../../../lib/sign.ts";
import { rate, recorded } from "../../../../lib/voice.ts";
import { timing } from "../voice/timing.ts";

export const maxDuration = 120;

/**
 * Reads the lines in the visitor's own voice. The words are theirs, so the clip has to carry a pass, which is only given
 * for a voice whose owner agreed to this use aloud. A pass from the dialogue studio doesn't work here.
 */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const body = await readBody(request, 1_100_000);
  let input: z.infer<typeof ownInput>, clip: Buffer | null = null, given = "";
  try {
    const form = await new Response(new Uint8Array(body ?? []), { headers: { "Content-Type": request.headers.get("content-type") ?? "" } }).formData();
    input = ownInput.parse(JSON.parse(String(form.get("lines"))));
    const file = form.get("clip");
    if (file instanceof Blob) clip = recorded(Buffer.from(await file.arrayBuffer()), rate, 5, 15);
    given = String(form.get("pass"));
  } catch {
    return problem("These lines can't be voiced. Keep each one under 300 letters.", 400);
  }
  const wrong = input.lines.find((l) => !speakable(l.text, input.language));
  if (wrong) return problem(`Write every line in the letters of the language it's spoken in. This one isn't: “${wrong.text.slice(0, 60)}”`, 422);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    if (!clip || !passFits(given, clip, "video")) return problem("Your voice needs your permission again. Record it once more.", 403);
    const letters = input.lines.reduce((sum, l) => sum + l.text.length, 0);
    pass = await enter(request, "own", (letters * 4) / 1000);
    const { meter } = pass;
    const result = await speakAs(clip, input.clean, input, meter);
    note("own", meter, { language: input.language, matched: result.matched, lines: input.lines.length });
    return audio(result.audio, timing(result));
  } catch (error) {
    return sorry(error, "Your voice couldn't say these lines. Try changing the words, or record your voice again in a quieter place.");
  } finally {
    await pass?.done();
  }
}
