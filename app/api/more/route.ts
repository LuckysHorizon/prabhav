import { randomUUID } from "node:crypto";
import { z } from "zod";
import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../lib/http.ts";
import { isOurDraft, sign } from "../../../lib/sign.ts";
import { draft } from "../../../lib/types.ts";
import { direct } from "../../../lib/writing.ts";

export const maxDuration = 60;

const body = z.object({ scene: z.string().trim().min(8).max(4000), drafts: z.array(draft).min(1).max(5) });

/** Directs the lines that were written but not shown, once someone asks to see them. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = body.safeParse(await readJson(request));
  if (!input.success) return problem("These lines can't be opened. Write the scene again.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    const { scene, drafts } = input.data;
    if (!drafts.every(isOurDraft)) return problem("Only lines written in Prabhav can be opened.", 403);
    pass = await enter(request, "more");
    const { meter } = pass;
    const directed = await direct(scene, drafts, meter);
    note("more", meter);
    const takes = drafts.map(({ language, speaker, technique, text }, i) =>
      sign({ id: randomUUID(), language, speaker, technique, text, ...directed[i] }));
    return Response.json({ takes }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error);
  } finally {
    await pass?.done();
  }
}
