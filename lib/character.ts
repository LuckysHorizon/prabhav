import type { Delivery, Language } from "./types.ts";
import { voices } from "./voices.ts";

export type Rule = { written: string; spoken: string };
export type Casting = { voice: string; speaker: "man" | "woman"; pace: Delivery; region: string; rules: Rule[] };
export type Character = { id: string; name: string; cast: Partial<Record<Language, Casting>> };

/** Prefer the same stock actor whenever available in the new language. */
export function casting(person: Character | undefined, language: Language, current: Pick<Casting, "voice" | "speaker">): Casting {
  const saved = person?.cast[language];
  if (saved) return saved;
  const first = Object.values(person?.cast ?? {})[0];
  const speaker = first?.speaker ?? current.speaker;
  const list = voices[language][speaker];
  const voice = list.find(v => v.id === (first?.voice ?? current.voice)) ?? list[0];
  return { speaker, voice: voice.id, region: "", pace: first?.pace ?? "open", rules: [] };
}

// One written token maps to one spoken token, keeping word timestamps aligned.
// Unicode marks are part of a name. Numbers and currency are never rewritten.
export function pronounce(text: string, rules: Rule[]) {
  const names = new Map<string,string>();
  for (const rule of rules) {
    const key = rule.written.normalize().toLowerCase();
    if (![key, rule.spoken].every(s => /^[\p{L}][\p{L}\p{M}\u200c\u200d-]{0,63}$/u.test(s))) throw new Error("Use one word per box, with letters or hyphens only.");
    if (names.has(key)) throw new Error("Each spelling needs only one pronunciation.");
    names.set(key, rule.spoken);
  }
  const result = text.replace(/[\p{L}\p{M}\p{N}_\u200c\u200d-]+/gu, word => names.get(word.normalize().toLowerCase()) ?? word);
  if (result.length > 300) throw new Error("The spoken line exceeds 300 characters. Shorten the pronunciation.");
  return result;
}
