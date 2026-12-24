import { randomUUID } from "node:crypto";
import { explain, problem, readJson, sameSite } from "../../../lib/http.ts";
import { Meter } from "../../../lib/sarvam.ts";
import { sign } from "../../../lib/sign.ts";
import { sceneInput, type TakesEvent } from "../../../lib/types.ts";
import { writeTakes } from "../../../lib/writing.ts";

export const maxDuration = 120;

export async function POST(request: Request) {
  if (!sameSite(request)) return problem("This request didn't come from Prabhav.", 403);
  const input = sceneInput.safeParse(await readJson(request));
  if (!input.success) {
    const issue = input.error.issues[0];
    return problem(issue.path[0] === "scene" ? issue.message : "This scene couldn't be read. Reload the page and try again.", 400);
  }

  const { language, speaker } = input.data;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: TakesEvent) => {
        try { controller.enqueue(encoder.encode(JSON.stringify(event) + "\n")); } catch { /* The writer left. */ }
      };
      const meter = new Meter();
      try {
        const result = await writeTakes(input.data, meter, (step) => send({ step }));
        const finish = (t: (typeof result.takes)[number]) => sign({ id: randomUUID(), language, speaker, ...t });
        send({ takes: result.takes.map(finish), more: result.more.map(finish) });
        console.log(JSON.stringify({ event: "takes", language, rupees: Number(meter.rupees.toFixed(3)), calls: meter.calls.map((c) => [c.name, c.ms]) }));
      } catch (error) {
        send({ error: explain(error).message });
      }
      try { controller.close(); } catch { /* Already closed. */ }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
