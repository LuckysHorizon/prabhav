import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readBody, sorry, stream } from "../../../lib/http.ts";
import { fileProblem, prepare, scan } from "../../../lib/scan.ts";
import type { ScanEvent } from "../../../lib/types.ts";

export const maxDuration = 120;

export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  // Vercel accepts requests up to 4.5 MB. The browser shrinks photos first.
  const file = await readBody(request, 4_000_000);
  if (!file) return problem("This file is too big. Use a photo, or a PDF under 4 MB.", 413);

  let page: Awaited<ReturnType<typeof prepare>>;
  try {
    page = await prepare(file);
  } catch (error) {
    return problem(fileProblem(error), 400);
  }
  let pass: Awaited<ReturnType<typeof enter>>;
  try {
    pass = await enter(request, "scan", page.pages * 0.5);
  } catch (error) {
    return sorry(error);
  }
  const { meter, done } = pass;
  return stream<ScanEvent>(async (send) => {
    const result = await scan(page, meter, (step) => send({ step }));
    send("scenes" in result ? { scan: result } : result);
    // The script itself is never logged.
    note("scan", meter, { pages: page.pages, scenes: "scenes" in result ? result.scenes.length : 0 });
  }, done);
}
