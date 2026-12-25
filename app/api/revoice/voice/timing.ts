import type { speak } from "../../../../lib/recast.ts";

/** Where each line and each word is inside the recording. */
export const timing = (result: Pick<Awaited<ReturnType<typeof speak>>, "spans" | "words">) => ({
  "X-Lines": result.spans.map((s) => `${s.from}-${s.to}`).join(","),
  "X-Words": result.words.map((l) => l.map((w) => `${w.start.toFixed(2)}-${w.end.toFixed(2)}`).join(",")).join(";"),
});
