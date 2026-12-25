import { z } from "zod";
import { call, type Meter } from "./sarvam.ts";
import type { Word } from "./revoice.ts";
import type { Language } from "./types.ts";
import { wav } from "./voice.ts";

const heard = z.object({ transcript: z.string() });

/** Cuts long speech where it is quietest, since Sarvam takes 30 seconds at a time. */
export function pieces(sound: Buffer, hz: number): Buffer[] {
  const [least, most] = [20 * hz, 28 * hz];
  const parts: Buffer[] = [];
  let at = 0;
  while (sound.length / 2 - at > most) {
    const step = Math.round(hz / 10);
    let cut = at + most, quietest = Infinity;
    for (let i = at + least; i + step <= at + most; i += step) {
      let loud = 0;
      for (let n = i; n < i + step; n += 4) loud += Math.abs(sound.readInt16LE(n * 2));
      if (loud < quietest) { quietest = loud; cut = i + (step >> 1); }
    }
    parts.push(sound.subarray(at * 2, cut * 2));
    at = cut;
  }
  parts.push(sound.subarray(at * 2));
  return parts;
}

/** The name our own users say most is often written down wrong. */
export const named = (text: string) => text.replace(/\bS[eau]rv[aeu]m(?=\b|'|’)/gi, "Sarvam");

const timed = z.object({
  language_code: z.string().nullish(),
  words: z.array(z.object({ text: z.string(), start: z.number().nullable(), end: z.number().nullable() })).nullish(),
});

/** Sarvam Saaras. Every word with the moment it is said, in any of its 23 languages. Leave out `language` to have it recognised. `names` are words it should listen for. */
export async function hearWords(sound: Buffer, hz: number, meter: Meter, language?: string, names: string[] = []): Promise<{ language: string; words: Word[] }> {
  let at = 0;
  const found = await Promise.all(pieces(sound, hz).map(async (part) => {
    const from = at, long = part.length / 2 / hz;
    at += long;
    const form = new FormData();
    form.set("file", new Blob([new Uint8Array(wav(part, hz))], { type: "audio/wav" }), "speech.wav");
    form.set("model", "saaras:v4");
    form.set("mode", "transcribe");
    form.set("language_code", language ?? "unknown");
    form.set("timestamp_granularity", "word");
    if (names.length) form.set("keyterms", JSON.stringify(names));
    const start = Date.now();
    const reply = timed.parse(await call("/speech-to-text", form, 30_000));
    meter.add("hear", Date.now() - start, (long / 3600) * 30);
    let last = 0;
    const words = (reply.words ?? []).filter((w) => w.text.trim()).map((w) => {
      // A word that couldn't be timed sits right after the one before it.
      const begin = Math.max(last, w.start ?? last);
      last = Math.min(long, Math.max(begin + 0.05, w.end ?? begin + 0.25));
      return { text: named(w.text.trim()), start: from + begin, end: from + last };
    });
    return { language: reply.language_code ?? "", words };
  }));
  const said = new Map<string, number>();
  for (const f of found) if (f.language) said.set(f.language, (said.get(f.language) ?? 0) + f.words.length);
  return { language: language ?? [...said].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "", words: found.flatMap((f) => f.words) };
}

/** Sarvam Saaras, speech to text. `language` is left out when the speaker may mix languages. */
export async function hear(sound: Buffer, hz: number, meter: Meter, language?: Language) {
  const texts = await Promise.all(pieces(sound, hz).map(async (part) => {
    const form = new FormData();
    form.set("file", new Blob([new Uint8Array(wav(part, hz))], { type: "audio/wav" }), "speech.wav");
    form.set("model", "saaras:v4");
    form.set("mode", language ? "transcribe" : "codemix");
    form.set("language_code", language ?? "unknown");
    const start = Date.now();
    const { transcript } = heard.parse(await call("/speech-to-text", form, 30_000));
    meter.add("hear", Date.now() - start, (part.length / 2 / hz / 3600) * 30);
    return transcript.trim();
  }));
  return texts.filter(Boolean).join(" ");
}
