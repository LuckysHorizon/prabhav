import { randomUUID } from "node:crypto";
import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry, stream } from "../../../lib/http.ts";
import { sign, signDraft } from "../../../lib/sign.ts";
import { sceneInput, type TakesEvent } from "../../../lib/types.ts";
import { writeTakes } from "../../../lib/writing.ts";

export const maxDuration = 120;

export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = sceneInput.safeParse(await readJson(request));
  if (!input.success) {
    const issue = input.error.issues[0];
    return problem(issue.path[0] === "scene" ? issue.message : "This scene couldn't be read. Reload the page and try again.", 400);
  }

  const { language, speaker } = input.data;
  let pass: Awaited<ReturnType<typeof enter>>;
  try {
    pass = await enter(request, "takes");
  } catch (error) {
    return sorry(error);
  }
  const { meter, done } = pass;
  return stream<TakesEvent>(async (send) => {
    const result = await writeTakes(input.data, meter, (step) => send({ step }));
    send({
      takes: result.takes.map((t) => sign({ id: randomUUID(), language, speaker, ...t })),
      more: result.more.map((d) => signDraft({ language, speaker, ...d })),
    });
    note("takes", meter, { language });
  }, done);
}
