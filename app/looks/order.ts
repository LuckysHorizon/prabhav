/** Letters that are read from right to left. */
const leftward = /\p{Script=Arabic}/u, plain = /[\p{L}\p{N}]/u;

/**
 * Where each word of a right-to-left row starts, counted from the row's left end. Words come in the order they're said.
 * English words that follow each other, such as "Tea Shop", still read from left to right among themselves.
 */
export function fromRight(words: { text: string; wide: number }[], gap: number): number[] {
  const runs: number[][] = [], english = (i: number) => !leftward.test(words[i].text) && plain.test(words[i].text);
  words.forEach((_, i) => { if (i && english(i) && english(i - 1)) runs.at(-1)!.push(i); else runs.push([i]); });
  const at: number[] = [];
  let x = 0;
  for (const run of runs.reverse()) for (const i of run) { at[i] = x; x += words[i].wide + gap; }
  return at;
}
