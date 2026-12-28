#!/usr/bin/env node
// Performs one directed line with Sarvam's latest TTS model and writes a WAV file. Needs Node 20 or later and nothing else.
//
//   node perform.mjs line.json out.wav     performs it (needs SARVAM_API_KEY and SARVAM_TTS_MODEL)
//   node perform.mjs line.json --dry       prints the requests it would send, and spends nothing
//
// line.json: { "language": "te-IN", "voice": "pooja_te_conversation", "speaker": "woman", "delivery": "open",
//              "beats": [{ "text": "...", "emotion": "whisper" }, { "text": "...", "emotion": "sad", "sound": "sigh" }] }
// emotion: cold, warm, joyful, sad, angry, afraid, unsure, whisper or shout. sound: laugh, cry, sigh or cough. delivery: held, open or rush.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const rate = 24000, most = 480;
const tags = { cold: "", warm: "happy", joyful: "happy", sad: "sad", angry: "angry", afraid: "fear", unsure: "confused", whisper: "whisper", shout: "shout" };
const sounds = { none: "", laugh: "[LAUGH] ", cry: "[CRY] ", sigh: "[SIGH] ", cough: "[COUGH] " };

export function script(beats, delivery = "open") {
  const turn = delivery === "rush" ? " " : "\n\n";
  let open = "", text = "";
  beats.forEach((beat, i) => {
    const hardens = beat.emotion === "cold" && beats[i - 1]?.emotion === "cold" && i === beats.length - 1;
    const tag = hardens ? "angry" : tags[beat.emotion];
    if (tag !== open) {
      if (i) text = `${text.trimEnd()}${open && `</${open}>`}${turn}`;
      if (tag) text += `<${tag}>`;
      open = tag;
    }
    text += `${sounds[beat.sound ?? "none"]}${beat.text.trim()} `;
  });
  return text.trim();
}

/** Whispered beats go alone, and no request is longer than the model takes. */
export function parts(beats) {
  const out = [];
  for (const beat of beats) {
    const last = out.at(-1);
    if (last && beat.emotion !== "whisper" && last.at(-1).emotion !== "whisper" && script([...last, beat]).length <= most) last.push(beat);
    else out.push([beat]);
  }
  return out;
}

export function settings(beats, delivery, speaker) {
  const cold = beats.some((b) => b.emotion === "cold"), hard = beats.some((b) => b.emotion === "angry" || b.emotion === "shout");
  return {
    pace: cold && !hard && delivery === "open" ? 0.92 : { held: 0.9, open: 1, rush: 1.12 }[delivery],
    pitch: cold ? -0.25 : !hard ? 0 : speaker === "man" ? -0.2 : -0.1,
  };
}

/** Says what is wrong with a line before any money is spent. */
export function problems({ language, voice, speaker, delivery = "open", beats }) {
  const out = [];
  if (!/^[a-z]{2}-IN$/.test(language ?? "")) out.push('language must look like "te-IN"');
  if (!voice) out.push("voice is missing. Without one the model uses an English voice for every language");
  if (speaker !== "man" && speaker !== "woman") out.push('speaker must be "man" or "woman"');
  if (!["held", "open", "rush"].includes(delivery)) out.push("delivery must be held, open or rush");
  if (!Array.isArray(beats) || !beats.length) return [...out, "beats is empty"];
  beats.forEach((b, i) => {
    if (!b.text?.trim()) out.push(`beat ${i + 1} has no words`);
    if (/[<>[\]{}*_#]/.test(b.text ?? "")) out.push(`beat ${i + 1} has markup in its words. Use emotion and sound instead`);
    if (!Object.hasOwn(tags, b.emotion ?? "")) out.push(`beat ${i + 1}: emotion must be one of ${Object.keys(tags).join(", ")}`);
    if (!Object.hasOwn(sounds, b.sound ?? "none")) out.push(`beat ${i + 1}: sound must be one of ${Object.keys(sounds).join(", ")}`);
    if ((b.text ?? "").length > most - 40) out.push(`beat ${i + 1} is too long. Split it between sentences`);
  });
  return out;
}

const samples = (wav) => {
  for (let at = 12; at + 8 <= wav.length;) {
    const size = wav.readUInt32LE(at + 4);
    if (wav.toString("ascii", at, at + 4) === "data") return wav.subarray(at + 8, at + 8 + 2 * Math.floor(Math.min(size, wav.length - at - 8) / 2));
    at += 8 + size + (size % 2);
  }
  throw new Error("The reply wasn't a WAV file.");
};
const bytes = (seconds) => Math.round(seconds * rate) * 2;

/** life: movement in pitch and loudness. voiced: the share with a pitch, near 0 in a real whisper. level: loudness in dB. */
export function measure(sound) {
  const x = new Float32Array(Math.floor(sound.length / 6)), levels = [], pitches = [];
  for (let i = 0; i < x.length; i++) x[i] = (sound.readInt16LE(i * 6) + sound.readInt16LE(i * 6 + 2) + sound.readInt16LE(i * 6 + 4)) / 98304;
  let power = 0;
  for (let start = 0; start + 443 < x.length; start += 160) {
    let energy = 0;
    for (let i = 0; i < 320; i++) energy += x[start + i] ** 2;
    const level = 10 * Math.log10(energy / 320 + 1e-9);
    if (level < -48) continue;
    levels.push(level); power += energy / 320;
    let best = 0, lag = 0;
    for (let l = 18; l < 123; l++) {
      let product = 0, other = 0;
      for (let i = 0; i < 320; i += 2) { product += x[start + i] * x[start + i + l]; other += x[start + i + l] ** 2; }
      const match = product / Math.sqrt((energy / 2) * other + 1e-12);
      if (match > best + 0.02) { best = match; lag = l; }
    }
    if (best > 0.6) pitches.push(12 * Math.log2(8000 / lag));
  }
  if (levels.length < 5) return { life: 0, voiced: 0, level: -90 };
  levels.sort((a, b) => a - b); pitches.sort((a, b) => a - b);
  const at = (list, part) => list[Math.floor((list.length - 1) * part)] ?? 0, middle = at(pitches, 0.5), near = pitches.filter((p) => Math.abs(p - middle) < 11);
  const mean = near.reduce((a, b) => a + b, 0) / near.length, movement = near.length > 10 ? Math.sqrt(near.reduce((a, b) => a + (b - mean) ** 2, 0) / near.length) : 0;
  return { life: movement + (at(levels, 0.95) - at(levels, 0.2)) / 8, voiced: pitches.length / levels.length, level: 10 * Math.log10(power / levels.length + 1e-9) };
}

async function record(body) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST", signal: AbortSignal.timeout(90_000), headers: { "api-subscription-key": process.env.SARVAM_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.SARVAM_TTS_MODEL, speech_sample_rate: rate, output_audio_codec: "wav", ...body }),
    });
    if (response.ok) {
      const reply = await response.json();
      if (reply.warnings?.length) console.warn(`The model warns: ${JSON.stringify(reply.warnings)}`);
      return samples(Buffer.from(reply.audios[0], "base64"));
    }
    if (attempt >= 2 || (response.status !== 429 && response.status < 500)) throw new Error(`Sarvam answered ${response.status}. ${{ 400: "Check the voice, the language and the length.", 402: "No credits left.", 403: "The key is wrong.", 422: "This model isn't open to this account." }[response.status] ?? ""}`);
    await new Promise((done) => setTimeout(done, Math.min(5000, Number(response.headers.get("retry-after")) * 1000 || 600 * 2 ** attempt)));
  }
}

/** One part, recorded again once if it doesn't do what was asked. The better one is kept. */
async function perform(beats, body) {
  const whisper = beats.every((b) => b.emotion === "whisper"), least = beats.every((b) => b.emotion === "cold") ? 3.4 : 4.2;
  const look = (sound) => { const m = measure(sound); return { sound, ...m, good: whisper ? m.voiced <= 0.55 : m.life >= least }; };
  const first = look(await record(body));
  if (first.good) return { ...first, tries: 1 };
  const second = await record(body).then(look, () => first);
  // A much longer take usually means the voice wandered off the script.
  if (second.sound.length > first.sound.length * 1.5) return { ...first, tries: 2 };
  return { ...((whisper ? second.voiced < first.voiced : second.life > first.life) ? second : first), tries: 2 };
}

function trim(sound) {
  const step = bytes(0.01), quiet = (at) => { let p = 0; for (let i = at; i < at + step; i += 2) p += (sound.readInt16LE(i) / 32768) ** 2; return p / (step / 2) < 1e-5; };
  let from = 0, to = sound.length;
  while (from + step < to && quiet(from)) from += step;
  while (to - step > from && quiet(to - step)) to -= step;
  return Buffer.from(sound.subarray(Math.max(0, from - bytes(0.06)), Math.min(sound.length, to + bytes(0.06))));
}

function louder(sound, db) {
  const by = 10 ** (db / 20);
  for (let i = 0; i + 1 < sound.length; i += 2) sound.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(sound.readInt16LE(i) * by))), i);
  return sound;
}

function wav(sound) {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0); head.writeUInt32LE(36 + sound.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(sound.length, 40);
  return Buffer.concat([head, sound]);
}

async function main([file, out]) {
  if (!file || !out) return console.error("Use: node perform.mjs line.json out.wav   or   node perform.mjs line.json --dry"), 2;
  const line = JSON.parse(readFileSync(file, "utf8")), { language, voice, speaker, delivery = "open", beats } = line, wrong = problems(line);
  if (wrong.length) return console.error(wrong.join("\n")), 1;
  const jobs = parts(beats).map((some) => ({ some, body: { text: script(some, delivery), language_code: language, speaker: voice, ...settings(some, delivery, speaker) } }));
  if (out === "--dry") return console.log(JSON.stringify(jobs.map((j) => j.body), null, 2)), 0;
  for (const name of ["SARVAM_API_KEY", "SARVAM_TTS_MODEL"]) if (!process.env[name]) return console.error(`${name} isn't set.`), 1;
  const clips = [];
  // Two at a time. The model accepts only a few requests at once.
  for (let i = 0; i < jobs.length; i += 2) clips.push(...await Promise.all(jobs.slice(i, i + 2).map(({ some, body }) => perform(some, body))));
  const pause = Buffer.alloc(bytes({ held: 0.4, open: 0.28, rush: 0.12 }[delivery]));
  const sound = Buffer.concat(clips.flatMap((c, i) => {
    const piece = clips.length > 1 ? trim(c.sound) : Buffer.from(c.sound);
    // Whispers come back at different levels, some too quiet for a phone.
    if (jobs[i].some.every((b) => b.emotion === "whisper")) louder(piece, Math.max(-6, Math.min(9, -21 - c.level)));
    return i ? [pause, piece] : [piece];
  }));
  writeFileSync(out, wav(sound));
  console.log(JSON.stringify({ file: out, seconds: Number((sound.length / 2 / rate).toFixed(2)), clips: clips.map((c, i) => ({ text: jobs[i].body.text, life: Number(c.life.toFixed(1)), voiced: Number(c.voiced.toFixed(2)), tries: c.tries, good: c.good })) }, null, 2));
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main(process.argv.slice(2)).catch((error) => (console.error(error.message), 1));
