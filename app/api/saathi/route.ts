import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../lib/http.ts";
import { saathiInput, understand } from "../../../lib/saathi.ts";
import { recorded } from "../../../lib/voice.ts";

export const maxDuration = 60;

const hz = 16000;

/** Works out what someone wants from one spoken or typed request. The recording is not kept. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = saathiInput.safeParse(await readJson(request, 1_000_000));
  if (!input.success) return problem("That request couldn't be used. Say it in one or two sentences.", 400);
  const sound = input.data.sound ? recorded(Buffer.from(input.data.sound, "base64"), hz, 0.2, 21) : null;
  if (input.data.sound && !sound) return problem("That recording couldn't be used. Try again.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "saathi");
    const { meter } = pass;
    const wish = await understand(input.data, sound, hz, meter);
    note("saathi", meter, { language: wish.language, deed: wish.deed });
    return Response.json(wish, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "That request couldn't be used. Say it in different words.");
  } finally {
    await pass?.done();
  }
}
