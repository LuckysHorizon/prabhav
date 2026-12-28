#!/usr/bin/env node
// Finds what a voice will say wrong, before you pay for it. Needs Node 20 or later and nothing else.
//
//   node check-script.mjs script.txt te-IN      one line of speech on each line of the file. Exit code 1 if anything was found
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const scripts = { "te-IN": "Telugu", "hi-IN": "Devanagari", "mr-IN": "Devanagari", "ta-IN": "Tamil", "bn-IN": "Bengali", "gu-IN": "Gujarati", "kn-IN": "Kannada", "ml-IN": "Malayalam", "pa-IN": "Gurmukhi", "od-IN": "Oriya", "en-IN": "Latin" };
const has = (script, text) => new RegExp(`\\p{Script=${script}}`, "u").test(text);

export function check(text, language) {
  const own = scripts[language], found = [], say = (problem, fix) => found.push({ problem, fix });
  const words = text.replace(/https?:\S+|<\/?[a-z]+>|\[[A-Z]+\]/g, " ").split(/\s+/).filter((w) => /\p{L}/u.test(w));
  if (/https?:|www\./.test(text)) say("a link", "Say where to find it instead");
  if (/[*_#{}|~`]|\]\(/.test(text)) say("Markdown or other markup", "Remove it");
  if (/\p{Extended_Pictographic}/u.test(text)) say("an emoji", "Remove it");
  if (/<(?!\/?(?:happy|sad|angry|fear|confused|whisper|shout)>)[^>]*>|\[(?!(?:LAUGH|CRY|SIGH|COUGH)\])[^\]]*\]|\((?:whisper|angr|sad|laugh|shout)[a-z]*\)/i.test(text)) say("a direction the voice doesn't know", "It would be read aloud. Use the tags in direct-emotion");
  for (const other of new Set(Object.values(scripts))) if (other !== own && other !== "Latin" && has(other, text)) say(`${other} letters`, `Write it in ${own} letters`);
  if (own !== "Latin") {
    const latin = words.filter((w) => has("Latin", w) && !/^[^\p{L}]*[A-Z]{2,5}[^\p{L}]*$/u.test(w));
    if (latin.length) say(`words in English letters: ${latin.slice(0, 8).join(", ")}`, `Spell them by their sound in ${own} letters`);
  }
  if (/\b\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?\b/.test(text)) say("a date in numbers", "Write the day and the name of the month");
  else if (/\b\d{1,2}:\d{2}\b/.test(text)) say("a clock time", "Write it the way people say it");
  if (/(?:\d[ -]?){10,}/.test(text)) say("a phone number or a long code", "Write the digits as words, in groups");
  else if (/[₹$%]|\brs\b|\d,\d/i.test(text)) say("an amount or a percentage", "Write it in words");
  if (/\b(?:Dr|Mr|Mrs|Ms|St|No|vs|etc|approx)\./i.test(text)) say("a short form", "Write the whole word");
  for (const sentence of text.split(/[.!?।…]+/)) { const n = sentence.trim().split(/\s+/).filter(Boolean).length; if (n > 20) say(`a sentence of ${n} words`, "Split it. Aim for 15 or fewer"); }
  if (text.length > 500) say(`${text.length} characters`, "Sarvam's latest TTS model takes 500 in one request, tags included. Split between sentences");
  return found;
}

function main([file, language]) {
  if (!file || !scripts[language]) return console.error(`Use: node check-script.mjs script.txt language\nLanguages: ${Object.keys(scripts).join(", ")}`), 2;
  const lines = readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).map((text, i) => ({ line: i + 1, text: text.trim() })).filter((l) => l.text);
  const found = lines.flatMap(({ line, text }) => check(text, language).map((f) => ({ line, ...f })));
  console.log(JSON.stringify({ lines: lines.length, found }, null, 2));
  return found.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
