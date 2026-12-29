import { enter, refuse } from "../../../lib/gate.ts";
import { isMessage } from "../../../lib/feelings.ts";
import { note, problem, readJson, sorry } from "../../../lib/http.ts";
import { changeFeelings, messageInput, readMessage, refeel, Unfit } from "../../../lib/message.ts";
import { isOurs } from "../../../lib/sign.ts";
import { take } from "../../../lib/types.ts";

export const maxDuration = 120;

const change = refeel.extend({ take });
const send = (body: object) => Response.json(body, { headers: { "Cache-Control": "no-store" } });

/** Reads what a message means, ready for a voice. Sent back with other feelings, it is only marked again, which is free. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const body = await readJson(request);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    if (body && typeof body === "object" && "take" in body) {
      const asked = change.safeParse(body);
      if (!asked.success || asked.data.feelings.length !== asked.data.take.beats.length) return problem("Those feelings can't be used.", 400);
      if (!isMessage(asked.data.take) || !isOurs(asked.data.take)) return problem("Only messages read by Prabhav can be changed.", 403);
      return send({ take: changeFeelings(asked.data.take, asked.data.feelings, asked.data.delivery), changed: false });
    }
    const input = messageInput.safeParse(body);
    if (!input.success) return problem(input.error.issues[0]?.message ?? "Write your message first.", 400);
    pass = await enter(request, "message");
    const read = await readMessage(input.data, pass.meter);
    note("message", pass.meter, { language: read.take.language, changed: read.changed });
    return send(read);
  } catch (error) {
    if (error instanceof Unfit) return problem(error.message, 422);
    return sorry(error, "This message couldn't be read. Try other words.");
  } finally {
    await pass?.done();
  }
}
