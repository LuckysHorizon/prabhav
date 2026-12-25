export type Said = { who: "you" | "partner"; text: string };

const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/** Adds what was just said. Lines said in pieces read as one. */
export function join(script: Said[], said: Said): Said[] {
  const last = script.at(-1), before = script.at(-2);
  // After a pause in the middle of a line, the whole line comes again. It replaces its first half and the reply that was cut off.
  if (said.who === "you" && last?.who === "partner" && before?.who === "you" && bare(said.text).startsWith(bare(before.text))) return [...script.slice(0, -2), said];
  if (last?.who !== said.who) return [...script, said];
  const text = bare(said.text).startsWith(bare(last.text)) ? said.text : `${last.text} ${said.text}`;
  return [...script.slice(0, -1), { who: said.who, text }];
}
