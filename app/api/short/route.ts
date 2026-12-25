import { randomUUID } from "node:crypto";
import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../lib/http.ts";
import { shortInput, writeShort } from "../../../lib/short.ts";
import { sign } from "../../../lib/sign.ts";

export const maxDuration = 90;

/** Looks at stills from someone's clips and writes a Short to a template. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = shortInput.safeParse(await readJson(request, 3_000_000));
  if (!input.success) {
    const own = input.error.issues.find((i) => i.path[0] === "idea");
    return problem(own?.message ?? "We couldn't read those clips. Remove one and try again.", 400);
  }
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "short");
    const { meter } = pass;
    const { seen, parts, line } = await writeShort(input.data, meter);
    note("short", meter, { language: input.data.language, parts: parts.length, stills: input.data.frames.length });
    return Response.json({ seen, parts, take: sign({ id: randomUUID(), ...line }) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "This Short couldn't be written. Try describing it in different words.");
  } finally {
    await pass?.done();
  }
}
