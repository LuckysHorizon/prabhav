import { randomUUID } from "node:crypto";
import { z } from "zod";
import { explain, note, problem, readJson, sameSite } from "../../../lib/http.ts";
import { Meter } from "../../../lib/sarvam.ts";
import { isOurDraft, sign } from "../../../lib/sign.ts";
import { draft } from "../../../lib/types.ts";
import { direct } from "../../../lib/writing.ts";

export const maxDuration = 60;

const body = z.object({ scene: z.string().trim().min(8).max(4000), drafts: z.array(draft).min(1).max(5) });

/** Directs the lines that were written but not shown, once someone asks to see them. */
export async function POST(request: Request) {
  if (!sameSite(request)) return problem("This request didn't come from Prabhav.", 403);
  const input = body.safeParse(await readJson(request));
  if (!input.success) return problem("These lines can't be opened. Write the scene again.", 400);
  try {
    const { scene, drafts } = input.data;
    if (!drafts.every(isOurDraft)) return problem("Only lines written in Prabhav can be opened.", 403);
    const meter = new Meter();
    const directed = await direct(scene, drafts, meter);
    note("more", meter);
    const takes = drafts.map(({ language, speaker, technique, text }, i) =>
      sign({ id: randomUUID(), language, speaker, technique, text, ...directed[i] }));
    return Response.json({ takes }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const { message, status } = explain(error);
    return problem(message, status);
  }
}
