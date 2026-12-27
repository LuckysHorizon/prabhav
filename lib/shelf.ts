import { languages, type Language } from "./types.ts";

/** One video in a folder. `at` is when it was last changed. */
export type Shown = { name: string; at: number };

/** Newest first, because the one just filmed is the one most often wanted. */
export const listed = <T extends Shown>(found: T[]): T[] => [...found].sort((a, b) => b.at - a.at || a.name.localeCompare(b.name));

/** The moment in a camera's own file name. A copied file keeps it, when its date on disk is lost. */
function taken(name: string): number | null {
  const found = name.match(/(?<!\d)(20\d\d)(\d\d)(\d\d)[_-](\d\d)(\d\d)\d\d/)?.slice(1).map(Number);
  return found && found[1] >= 1 && found[1] <= 12 && found[2] <= 31 && found[3] < 24 ? new Date(found[0], found[1] - 1, found[2], found[3], found[4]).getTime() : null;
}

/** Cameras name videos "VID_20261224_183015". Read aloud that says nothing, so the day and time are said instead. */
export function spoken({ name, at }: Shown, language: Language): string {
  const plain = name.replace(/\.\w+$/, "").replace(/[_\-.]+/g, " ").replace(/\s+/g, " ").trim();
  const letters = plain.replace(/\b(vid|img|mov|pxl|video|whatsapp|screen ?recording|trim|dji|gx|gh|wa\d*|at|am|pm)\b/gi, "").replace(/[^\p{L}]/gu, "");
  if (letters.length > 2) return plain.slice(0, 60);
  return new Intl.DateTimeFormat(`${languages[language].html}-IN`, { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", dayPeriod: "long", hour12: true, numberingSystem: "latn" }).format(taken(name) ?? at);
}
