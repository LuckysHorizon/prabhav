import { enter, refuse } from "../../../../lib/gate.ts";
import { audio, note, problem, readJson, sorry } from "../../../../lib/http.ts";
import { speak, speakable } from "../../../../lib/recast.ts";
import { voiceInput } from "../../../../lib/revoice.ts";
import { voices } from "../../../../lib/voices.ts";

export const maxDuration = 120;

/** Reads the lines in one of our voices. These are the visitor's own words, so only the money limits apply, never a copied voice. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = voiceInput.safeParse(await readJson(request));
  if (!input.success) return problem("These lines can't be voiced. Keep each one under 300 letters.", 400);
  const { lines, language, speaker, voice } = input.data;
  if (!voices[language][speaker].some((v) => v.id === voice)) return problem("That voice isn't available.", 400);
  const wrong = lines.find((l) => !speakable(l.text, language));
  if (wrong) return problem(`Write every line in the letters of the language it's spoken in. This one isn't: “${wrong.text.slice(0, 60)}”`, 422);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    const letters = lines.reduce((sum, l) => sum + l.text.length, 0);
    pass = await enter(request, "revoice", (letters * 4) / 1000);
    const { meter } = pass;
    const result = await speak(input.data, meter);
    note("revoice", meter, { language, backup: result.usedBackup, matched: result.matched, lines: lines.length });
    return audio(result.audio, { "X-Lines": result.spans.map((s) => `${s.from}-${s.to}`).join(","), "X-Words": result.words.map((l) => l.map((w) => `${w.start.toFixed(2)}-${w.end.toFixed(2)}`).join(",")).join(";"), "X-Voice": result.usedBackup ? "backup" : "main" });
  } catch (error) {
    return sorry(error, "These lines couldn't be voiced. Try changing the words.");
  } finally {
    await pass?.done();
  }
}
