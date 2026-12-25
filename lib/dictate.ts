import { z } from "zod";
import { hear, named, pieces } from "./hear.ts";
import { call, type Meter } from "./sarvam.ts";
import { wav } from "./voice.ts";

const reply = z.object({ transcript: z.string(), text: z.string(), degraded: z.string().nullish() });

/**
 * Sarvam Dictate. Someone talks the way people do, and gets the words they meant: no "um", no false starts, and only the corrected version.
 * `heard` is what they really said, so they can have that instead.
 */
export async function dictate(sound: Buffer, hz: number, meter: Meter, { names = [], script = false }: { names?: string[]; script?: boolean } = {}): Promise<{ text: string; heard: string }> {
  const parts = await Promise.all(pieces(sound, hz).map(async (part) => {
    const form = new FormData();
    form.set("file", new Blob([new Uint8Array(wav(part, hz))], { type: "audio/wav" }), "speech.wav");
    form.set("mode", "codemix");
    form.set("style", JSON.stringify({ preset: "clean", ...script ? { rules: "Keep the speaker's language and their way of talking. Put each sentence on its own line." } : {} }));
    if (names.length) form.set("vocabulary", JSON.stringify(names.map((word) => ({ word }))));
    const start = Date.now();
    try {
      const said = reply.parse(await call("/v2/dictate", form, 14_000));
      if (!said.degraded) meter.add("dictate", Date.now() - start, (part.length / 2 / hz / 60) * 0.5);
      return { text: said.text.trim(), heard: said.transcript.trim() };
    } catch {
      // Plain speech to text still gives them their words.
      const text = await hear(part, hz, meter);
      return { text, heard: text };
    }
  }));
  const join = (key: "text" | "heard", gap: string) => named(parts.map((p) => p[key]).filter(Boolean).join(gap));
  return { text: join("text", script ? "\n" : " "), heard: join("heard", " ") };
}
