import { enter, refuse } from "../../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../../lib/http.ts";
import { scriptInput, writeScript } from "../../../../lib/script.ts";

export const maxDuration = 90;

/** Writes what a voice could say over a silent video. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = scriptInput.safeParse(await readJson(request, 800_000));
  if (!input.success) return problem(input.error.issues.find((i) => i.path[0] === "idea")?.message ?? "This script couldn't be started. Reload the page and try again.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "script");
    const { meter } = pass, lines = await writeScript(input.data, meter);
    note("script", meter, { language: input.data.language, seconds: Math.round(input.data.seconds), lines: lines.length });
    return Response.json({ lines }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "This script couldn't be written. Try describing it in different words.");
  } finally {
    await pass?.done();
  }
}
