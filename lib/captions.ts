import { toVtt } from "./describe.ts";

/** Caption files (.srt and .vtt): reading them, checking that people can follow them, and mending their timing. */
export type Cue = { from: number; to: number; text: string };
/** Letters a second that most people can read, and the most that is still comfortable. Letters in one caption, and the shortest time on screen. */
const easy = 17, most = 20, long = 84, brief = 1;

const letters = new Intl.Segmenter("und", { granularity: "grapheme" });
/** Letters as a reader sees them. In Indian scripts one letter can be several characters. */
export const lengthOf = (text: string) => [...letters.segment(text)].length;

const time = /(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;
const seconds = (text: string) => { const m = time.exec(text); return m ? Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, "0")) / 1000 : NaN; };
export function readCaptions(file: string): Cue[] {
  const cues: Cue[] = [];
  for (const block of file.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split(/\n\s*\n/)) {
    const rows = block.split("\n"), at = rows.findIndex((r) => r.includes("-->"));
    if (at < 0) continue;
    const [from, to] = rows[at].split("-->").map(seconds), text = rows.slice(at + 1).join(" ").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
    if (text && from >= 0 && to > from) cues.push({ from, to, text });
  }
  return cues.sort((a, b) => a.from - b.from);
}

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
export function checkCaptions(cues: Cue[]): { at: string; problem: string; text: string }[] {
  return cues.flatMap((c, i) => {
    const time = c.to - c.from, size = lengthOf(c.text), speed = size / time, next = cues[i + 1], found: string[] = [];
    if (speed > most) found.push(`Too fast to read: ${Math.round(speed)} letters a second. Up to ${most} is readable.`);
    if (time < brief) found.push(`On screen for only ${time.toFixed(1)} seconds.`);
    if (size > long) found.push(`Too long: ${size} letters at once. Up to ${long} fits two lines.`);
    if (next && next.from < c.to - 0.01) found.push("Overlaps the next caption.");
    return found.map((problem) => ({ at: clock(c.from), problem, text: c.text.slice(0, 80) }));
  });
}

/** Splits long captions, removes overlaps and gives fast ones the quiet time after them. The words are never changed. */
export function mendCaptions(cues: Cue[]): Cue[] {
  const parts = cues.flatMap((c, i): Cue[] => {
    const to = Math.min(c.to, Math.max(c.from + 0.1, cues[i + 1]?.from ?? Infinity));
    if (lengthOf(c.text) <= long) return [{ ...c, to }];
    const rows: string[] = [], count = Math.ceil(lengthOf(c.text) / (long * 0.8)), aim = lengthOf(c.text) / count;
    for (const word of c.text.split(" ")) {
      const last = rows.at(-1);
      if (last !== undefined && lengthOf(last) + lengthOf(word) / 2 < aim) rows[rows.length - 1] = `${last} ${word}`; else rows.push(word);
    }
    const all = rows.reduce((sum, r) => sum + lengthOf(r), 0);
    let at = c.from;
    return rows.map((text) => { const from = at; at += (lengthOf(text) / all) * (to - c.from); return { from, to: at, text }; });
  });
  return parts.map((c, i) => ({ ...c, to: Math.max(c.to, Math.min(parts[i + 1]?.from ?? Infinity, c.from + Math.max(brief, lengthOf(c.text) / easy))) }));
}
const stamp = (t: number) => { const ms = Math.round(t * 1000), two = (n: number) => String(n).padStart(2, "0"); return `${two(Math.floor(ms / 3600000))}:${two(Math.floor(ms / 60000) % 60)}:${two(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, "0")}`; };
/** The kind of caption file YouTube and most editors take. */
export const toSrt = (cues: Cue[]) => cues.map((c, i) => `${i + 1}\n${stamp(c.from)} --> ${stamp(c.to)}\n${c.text.replace(/\s+/g, " ").trim()}\n`).join("\n");
export const captionFile = (cues: Cue[]) => toVtt(cues);
