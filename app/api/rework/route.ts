import { randomUUID } from "node:crypto";
import { z } from "zod";
import { explain, note, problem, readJson, sameSite } from "../../../lib/http.ts";
import { rework } from "../../../lib/rework.ts";
import { Meter } from "../../../lib/sarvam.ts";
import { isOurs, sign } from "../../../lib/sign.ts";
import { changes, languageCodes, take } from "../../../lib/types.ts";

export const maxDuration = 60;

const body = z.object({
  scene: z.string().trim().min(8).max(4000), take, change: z.enum(changes), language: z.enum(languageCodes),
}).refine((b) => (b.change === "carry") !== (b.language === b.take.language));

/** Pushes one of our lines further, or carries it to another language. */
export async function POST(request: Request) {
  if (!sameSite(request)) return problem("This request didn't come from Prabhav.", 403);
  const input = body.safeParse(await readJson(request));
  if (!input.success) return problem("This line can't be changed. Write the scene again.", 400);
  try {
    const { scene, take: line, change, language } = input.data;
    if (!isOurs(line)) return problem("Only lines written in Prabhav can be changed.", 403);
    const meter = new Meter();
    const result = await rework(scene, line, change, language, meter);
    note("rework", meter, { change, language });
    return Response.json({ take: sign({ id: randomUUID(), ...result }) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const { message, status } = explain(error, "This line couldn't be changed. Try a different change.");
    return problem(message, status);
  }
}
