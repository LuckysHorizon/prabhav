import { randomUUID } from "node:crypto";
import { note, problem, readJson, sameSite, stream } from "../../../lib/http.ts";
import { Meter } from "../../../lib/sarvam.ts";
import { sign, signDraft } from "../../../lib/sign.ts";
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
  return stream<TakesEvent>(async (send) => {
    const meter = new Meter();
    const result = await writeTakes(input.data, meter, (step) => send({ step }));
    send({
      takes: result.takes.map((t) => sign({ id: randomUUID(), language, speaker, ...t })),
      more: result.more.map((d) => signDraft({ language, speaker, ...d })),
    });
    note("takes", meter, { language });
  });
}
