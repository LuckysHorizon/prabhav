import { z } from "zod";
import { call, type Meter } from "./sarvam.ts";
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
