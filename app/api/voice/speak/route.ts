import { enter, refuse } from "../../../../lib/gate.ts";
import { audio, note, problem, readBody, sorry } from "../../../../lib/http.ts";
import { isMessage } from "../../../../lib/feelings.ts";
import { kinds } from "../../../../lib/limits.ts";
import { listened } from "../../../../lib/message.ts";
import { isOurs, passFits } from "../../../../lib/sign.ts";
import { take } from "../../../../lib/types.ts";
import { performAs, rate, recorded } from "../../../../lib/voice.ts";

export const maxDuration = 120;

/** Performs one of our lines in the voice of an actor who gave permission. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const body = await readBody(request, 1_100_000);
  let form: FormData, line, clip: Buffer | null = null;
  try {
    form = await new Response(new Uint8Array(body ?? []), { headers: { "Content-Type": request.headers.get("content-type") ?? "" } }).formData();
    line = take.parse(JSON.parse(String(form.get("take"))));
    const file = form.get("clip");
    if (file instanceof Blob) clip = recorded(Buffer.from(await file.arrayBuffer()), rate, 5, 15);
  } catch {
    return problem("This take can't be played.", 400);
  }
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    if (!isOurs(line)) return problem("Only lines written in Prabhav can be played.", 403);
    const message = isMessage(line);
    if (!clip || !passFits(String(form.get("pass")), clip, message ? "message" : "scene")) return problem("This voice needs the actor's permission again. Record it once more.", 403);
    // Room for a second recording of a long line.
    pass = await enter(request, "clone", Math.max(0, (line.text.length * (message ? 8 : 4)) / 1000 + (message ? 1.2 : 0) - kinds.clone.most));
    const { meter } = pass;
    const voice = clip, make = () => performAs(voice, line, meter);
    const result = message ? await listened(line, meter, make) : { ...await make(), sure: true };
    note("clone", meter, { language: line.language });
    return audio(result.audio, { "X-Beat-Times": result.times.join(","), "X-Words": result.sure ? "clear" : "check" });
  } catch (error) {
    return sorry(error, "This voice couldn't say the line. Record the voice again in a quieter place.");
  } finally {
    await pass?.done();
  }
}
