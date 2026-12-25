import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../lib/http.ts";
import { captionsInput, spell, translate } from "../../../lib/letters.ts";

export const maxDuration = 90;

/** Caption lines in English letters, or in a language that only captions have. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = captionsInput.safeParse(await readJson(request, 60_000));
  if (!input.success) return problem("These captions can't be used. Keep each line under 300 letters.", 400);
  const wish = input.data;
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    // Translation is paid by the letter, and is done twice when a line goes missing.
    pass = await enter(request, wish.do, wish.do === "translate" ? wish.lines.join("").length * 0.004 : 0);
    const { meter } = pass;
    const lines = wish.do === "letters" ? await spell(wish.lines, wish.language, meter) : await translate(wish.lines, wish.from, wish.to, meter);
    note(wish.do, meter, { to: wish.do === "letters" ? wish.language : wish.to, lines: lines.length });
    return Response.json({ lines }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "These captions couldn't be made. Try again, or choose another language.");
  } finally {
    await pass?.done();
  }
}
