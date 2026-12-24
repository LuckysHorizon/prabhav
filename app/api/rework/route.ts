import { randomUUID } from "node:crypto";
import { z } from "zod";
import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../lib/http.ts";
import { placeIds } from "../../../lib/places.ts";
import { rework } from "../../../lib/rework.ts";
import { isOurs, sign } from "../../../lib/sign.ts";
import { changes, languageCodes, take } from "../../../lib/types.ts";

export const maxDuration = 60;

const body = z.object({
  scene: z.string().trim().min(8).max(4000), take, change: z.enum(changes), language: z.enum(languageCodes),
  place: z.enum(placeIds).default("everyday"),
}).refine((b) => (b.change === "carry") !== (b.language === b.take.language));

/** Pushes one of our lines further, or carries it to another language. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = body.safeParse(await readJson(request));
  if (!input.success) return problem("This line can't be changed. Write the scene again.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    const { scene, take: line, change, language, place } = input.data;
    if (!isOurs(line)) return problem("Only lines written in Prabhav can be changed.", 403);
    pass = await enter(request, "rework");
    const { meter } = pass;
    const result = await rework(scene, line, change, language, place, meter);
    note("rework", meter, { change, language });
    return Response.json({ take: sign({ id: randomUUID(), ...result }) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "This line couldn't be changed. Try a different change.");
  } finally {
    await pass?.done();
  }
}
