import { problem, readBody, sameSite, stream } from "../../../lib/http.ts";
import { Meter } from "../../../lib/sarvam.ts";
import { fileProblem, prepare, scan } from "../../../lib/scan.ts";
import type { ScanEvent } from "../../../lib/types.ts";

export const maxDuration = 120;

export async function POST(request: Request) {
  if (!sameSite(request)) return problem("This request didn't come from Prabhav.", 403);
  // Vercel accepts requests up to 4.5 MB. The browser shrinks photos first.
  const file = await readBody(request, 4_000_000);
  if (!file) return problem("This file is too big. Use a photo, or a PDF under 4 MB.", 413);

  let page: Awaited<ReturnType<typeof prepare>>;
  try {
    page = await prepare(file);
  } catch (error) {
    return problem(fileProblem(error), 400);
  }
  return stream<ScanEvent>(async (send) => {
    const meter = new Meter();
    const result = await scan(page, meter, (step) => send({ step }));
    send("scenes" in result ? { scan: result } : result);
    // The script itself is never logged.
    console.log(JSON.stringify({ event: "scan", pages: page.pages, scenes: "scenes" in result ? result.scenes.length : 0, rupees: Number(meter.rupees.toFixed(3)), calls: meter.calls.map((c) => [c.name, c.ms]) }));
  });
}
