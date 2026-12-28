#!/usr/bin/env node
// Checks a caption file, and mends what can be mended without changing a word. Needs Node 20 or later and nothing else.
//
//   node check-captions.mjs captions.srt                 lists the problems. Exit code 1 if there are any
//   node check-captions.mjs captions.srt mended.vtt      also writes a mended .srt or .vtt
import { readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import { pathToFileURL } from "node:url";

const fast = 20, longest = 84, shortest = 1, segments = new Intl.Segmenter("und", { granularity: "grapheme" });
/** Letters as people see them. A vowel sign belongs to its letter. */
export const letters = (text) => [...segments.segment(text.replace(/\s+/g, " ").trim())].length;
const seconds = (clock) => clock.replace(",", ".").split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
const clock = (s, dot) => { const ms = Math.round(s * 1000), two = (n) => String(n).padStart(2, "0"); return `${two(Math.floor(ms / 3600000))}:${two(Math.floor(ms / 60000) % 60)}:${two(Math.floor(ms / 1000) % 60)}${dot}${String(ms % 1000).padStart(3, "0")}`; };

export function read(file) {
  return file.replace(/^\uFEFF/, "").replace(/\r/g, "").split(/\n{2,}/).flatMap((block) => {
    const lines = block.split("\n"), at = lines.findIndex((l) => l.includes("-->"));
    const [, from, to] = /((?:\d+:)?\d+:\d+[.,]\d+)\s*-->\s*((?:\d+:)?\d+:\d+[.,]\d+)/.exec(lines[at] ?? "") ?? [], text = lines.slice(at + 1).join(" ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    return from && text ? [{ from: seconds(from), to: seconds(to), text }] : [];
  });
}

export function check(cues) {
  return cues.flatMap((c, i) => {
    const long = c.to - c.from, size = letters(c.text), found = [];
    if (long <= 0) found.push("ends before it starts");
    else if (long < shortest) found.push(`on screen for only ${long.toFixed(1)} s`);
    if (long > 0 && size / long > fast) found.push(`too fast: ${Math.round(size / long)} letters a second, the limit is ${fast}`);
    if (size > longest) found.push(`too long: ${size} letters, the limit is ${longest}`);
    if (cues[i + 1] && c.to > cues[i + 1].from + 0.001) found.push("still showing when the next one starts");
    return found.map((problem) => ({ caption: i + 1, at: clock(c.from, "."), problem, text: c.text }));
  });
}

export function mend(cues) {
  const flat = [...cues].sort((a, b) => a.from - b.from).map((c, i, all) => ({ ...c, to: all[i + 1] ? Math.min(c.to, all[i + 1].from) : c.to })).filter((c) => c.to > c.from);
  const split = flat.flatMap((c) => {
    const pieces = Math.ceil(letters(c.text) / longest), words = c.text.split(" ");
    if (pieces < 2 || words.length < pieces) return [c];
    const aim = letters(c.text) / pieces, rows = [""];
    for (const w of words) { const now = rows.at(-1); if (now && rows.length < pieces && letters(`${now} ${w}`) > aim) rows.push(w); else rows[rows.length - 1] = now ? `${now} ${w}` : w; }
    const all = rows.reduce((sum, r) => sum + letters(r), 0);
    let at = c.from;
    return rows.map((text) => { const from = at; at += ((c.to - c.from) * letters(text)) / all; return { from, to: at, text }; });
  });
  // Quiet time after a fast caption is given to it.
  return split.map((c, i) => ({ ...c, to: Math.max(c.to, Math.min(split[i + 1]?.from ?? Infinity, c.from + Math.max(1.5, letters(c.text) / 17))) }));
}

export const write = (cues, kind) => kind === ".srt"
  ? cues.map((c, i) => `${i + 1}\n${clock(c.from, ",")} --> ${clock(c.to, ",")}\n${c.text}\n`).join("\n")
  : `WEBVTT\n\n${cues.map((c) => `${clock(c.from, ".")} --> ${clock(c.to, ".")}\n${c.text}\n`).join("\n")}`;

function main([file, out]) {
  if (!file) return console.error("Use: node check-captions.mjs captions.srt [mended.vtt]"), 2;
  const cues = read(readFileSync(file, "utf8"));
  if (!cues.length) return console.error("No captions found. The file must be .srt or .vtt, in UTF-8."), 2;
  const before = check(cues), mended = out && mend(cues), after = mended ? check(mended) : before;
  if (mended) writeFileSync(out, write(mended, extname(out).toLowerCase()));
  console.log(JSON.stringify(mended ? { captions: cues.length, problems: before.length, written: out, left: after } : { captions: cues.length, problems: before }, null, 2));
  return after.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
