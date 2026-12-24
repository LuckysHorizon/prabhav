import { z } from "zod";
import { explain, problem, readJson, sameSite } from "../../../lib/http.ts";
import { Meter } from "../../../lib/sarvam.ts";
import { isOurs } from "../../../lib/sign.ts";
import { take } from "../../../lib/types.ts";
import { perform } from "../../../lib/voice.ts";
import { voices } from "../../../lib/voices.ts";

export const maxDuration = 120;

const body = z.object({ take, voice: z.string().max(60) });

export async function POST(request: Request) {
  if (!sameSite(request)) return problem("This request didn't come from Prabhav.", 403);
  const input = body.safeParse(await readJson(request));
  if (!input.success) return problem("This take can't be played.", 400);

  const { take: line, voice } = input.data;
  try {
    if (!isOurs(line)) return problem("Only lines written in Prabhav can be played.", 403);
    if (!voices[line.language][line.speaker].some((v) => v.id === voice)) return problem("That voice isn't available.", 400);

    const meter = new Meter();
    const result = await perform(line.beats, voice, line.language, meter);
    console.log(JSON.stringify({ event: "speak", language: line.language, backup: result.usedBackup, rupees: Number(meter.rupees.toFixed(3)), ms: Math.max(...meter.calls.map((c) => c.ms)) }));
    return new Response(new Uint8Array(result.audio), {
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
        "X-Beat-Times": result.times.join(","),
        "X-Voice": result.usedBackup ? "backup" : "main",
      },
    });
  } catch (error) {
    const { message, status } = explain(error);
    return problem(message, status);
  }
}
