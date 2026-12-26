import { lengthOf } from "./captions.ts";
import { captionsFrom, type Text } from "./editor.ts";
import { joined } from "./phrases.ts";
import type { Word } from "./revoice.ts";
import type { Language } from "./types.ts";

/** Scores our captions against scripts we know. The recordings are made by evals/captions.ts, and what was heard is kept in evals/captions.json. */
export type Take = { language: Language; said: string; seconds: number; words: Word[]; /** Where sound begins after a quiet moment, read from the recording. */ onsets: number[] };
/** One picture of a 24-picture-a-second film. */
export const frame = 1000 / 24;

const plain = (text: string) => text.normalize("NFC").toLowerCase().replace(/[\p{P}\p{S}\u200b-\u200d]/gu, " ").split(/\s+/).filter(Boolean);
/** The fewest changes that turn one list into the other, and which items of the second list are wrong. */
export function apart(a: string[], b: string[]): { off: number; wrong: Set<number> } {
  const rows = [b.map((_, i) => i + 1)];
  rows[0].unshift(0);
  for (let i = 1; i <= a.length; i++) { const last = rows[i - 1], next = [i]; for (let j = 1; j <= b.length; j++) next.push(Math.min(last[j] + 1, next[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))); rows.push(next); }
  const wrong = new Set<number>();
  for (let i = a.length, j = b.length; i || j;) {
    if (i && j && a[i - 1] === b[j - 1] && rows[i][j] === rows[i - 1][j - 1]) { i--; j--; }
    else if (i && j && rows[i][j] === rows[i - 1][j - 1] + 1) { wrong.add(--j); i--; }
    else if (j && rows[i][j] === rows[i][j - 1] + 1) wrong.add(--j);
    else i--;
  }
  return { off: rows[a.length][b.length], wrong };
}

export function scoreOne(t: Take) {
  const said = plain(t.said), tokens = t.words.flatMap((w, i) => plain(w.text).map((text) => ({ text, i }))), words = apart(said, tokens.map((x) => x.text)), a = [...said.join("")];
  return {
    language: t.language, words: said.length, off: words.off, letters: a.length, lettersOff: apart(a, [...tokens.map((x) => x.text).join("")]).off,
    /** Places in `t.words` that don't match the script. */
    wrong: new Set([...words.wrong].map((n) => tokens[n].i)),
    /** How far each word that follows a quiet moment starts from its sound, in milliseconds. */
    starts: t.onsets.map((o) => Math.round(t.words.map((w) => w.start - o).sort((p, q) => Math.abs(p) - Math.abs(q))[0] * 1000)),
  };
}

export function score(takes: Take[]) {
  const each = takes.map(scoreOne), sum = (of: (s: (typeof each)[number]) => number) => each.reduce((n, s) => n + of(s), 0), starts = each.flatMap((s) => s.starts), sizes = starts.map(Math.abs).sort((a, b) => a - b);
  return {
    each, words: sum((s) => s.words), right: (1 - sum((s) => s.off) / sum((s) => s.words)) * 100, letters: (1 - sum((s) => s.lettersOff) / sum((s) => s.letters)) * 100,
    seconds: Math.round(takes.reduce((n, t) => n + t.seconds, 0)), starts, middle: sizes[Math.floor((sizes.length - 1) / 2)], inFrame: sizes.filter((n) => n <= frame).length,
  };
}

export const lay = (t: Take): Text[] => captionsFrom(t.words, t.language, 26);
/** How the same words read once they are captions. Netflix asks for up to 22 letters a second and at least five sixths of a second on screen. */
export function reads(takes: Take[], laid = lay) {
  const rows = takes.flatMap((t) => laid(t).map((c, i, all) => ({ ...c, next: all[i + 1] }))), ends = rows.filter((r) => r.next);
  const share = (good: (r: (typeof rows)[number]) => boolean, of = rows) => Math.round((of.filter(good).length / of.length) * 100);
  return {
    captions: rows.length, letters: +(rows.reduce((s, r) => s + lengthOf(r.text), 0) / rows.length).toFixed(1),
    whole: share((r) => !joined(r.text.split(" ").at(-1)!, r.next!.text.split(" ")[0]), ends), time: share((r) => r.length >= 5 / 6 - 0.001), speed: share((r) => lengthOf(r.text) / r.length <= 22),
    alone: rows.filter((r) => r.words.length === 1).length, flicker: ends.filter((r) => { const gap = r.next!.start - r.start - r.length; return gap > 0.01 && gap < 0.5; }).length, overlap: ends.filter((r) => r.start + r.length > r.next!.start + 0.01).length,
  };
}
