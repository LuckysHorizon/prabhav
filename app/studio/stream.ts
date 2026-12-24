/** Reads one JSON object per line as they arrive. Throws the server's own message on an error. */
export async function follow<T extends object>(response: Response, onEvent: (event: Exclude<T, { error: string }>) => void) {
  if (!response.ok || !response.body) {
    throw new Error((await response.json().catch(() => null))?.error ?? "Something went wrong on our side. Try again.");
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    text += value ?? "";
    const rows = text.split("\n");
    text = rows.pop() ?? "";
    for (const row of rows) {
      const event = JSON.parse(row);
      if ("error" in event) throw new Error(event.error);
      onEvent(event);
    }
    if (done) return;
  }
}

/** Our own messages are written for people. The browser's are not. */
export const explain = (problem: unknown) =>
  problem instanceof Error && !(problem instanceof TypeError) && !(problem instanceof SyntaxError)
    ? problem.message : "We couldn't reach Prabhav. Check your connection and try again.";
