import { z } from "zod";
import { enter, refuse } from "../../../lib/gate.ts";
import { audio, note, problem, readJson, sorry } from "../../../lib/http.ts";
import { isMessage } from "../../../lib/feelings.ts";
import { kinds } from "../../../lib/limits.ts";
import { listened } from "../../../lib/message.ts";
import { isOurs } from "../../../lib/sign.ts";
import { take } from "../../../lib/types.ts";
import { perform } from "../../../lib/voice.ts";
import { voices } from "../../../lib/voices.ts";

export const maxDuration = 120;

const body = z.object({ take, voice: z.string().max(60) });

export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = body.safeParse(await readJson(request));
  if (!input.success) return problem("This take can't be played.", 400);

  const { take: line, voice } = input.data;
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    if (!isOurs(line)) return problem("Only lines written in Prabhav can be played.", 403);
    // A message is anyone's to say, so its sender may switch between men's and women's voices.
    const message = isMessage(line), speaker = message ? (["man", "woman"] as const).find((s) => voices[line.language][s].some((v) => v.id === voice)) : line.speaker;
    if (!speaker || !voices[line.language][speaker].some((v) => v.id === voice)) return problem("That voice isn't available.", 400);

    // Room for a second recording of a long line.
    pass = await enter(request, "speak", Math.max(0, (line.text.length * (message ? 8 : 4)) / 1000 + (message ? 1.2 : 0) - kinds.speak.most));
    const { meter } = pass;
    const make = () => perform({ ...line, speaker }, voice, meter);
    const result = message ? await listened(line, meter, make) : { ...await make(), sure: true };
    note("speak", meter, { language: line.language, backup: result.usedBackup });
    return audio(result.audio, { "X-Beat-Times": result.times.join(","), "X-Voice": result.usedBackup ? "backup" : "main", "X-Words": result.sure ? "clear" : "check" });
  } catch (error) {
    return sorry(error);
  } finally {
    await pass?.done();
  }
}
