import type { Beat, Language } from "./types.ts";
import { languageCodes, languages } from "./types.ts";

/** Voice messages: what the page and the server both need. Nothing here may be a secret. */
export const longest = 800;
export const isMessage = (take: { id: string }) => take.id.startsWith("msg-");

/** Everything the voice can really do with a sentence, in words a person would use. It says any other instruction aloud, so there is nothing to add here without testing it first. */
export const feelings = {
  calm: { name: "Calm", emotion: "calm", sound: "none" },
  warm: { name: "Loving", emotion: "warm", sound: "none" },
  joyful: { name: "Happy", emotion: "joyful", sound: "none" },
  laugh: { name: "Happy, with a laugh", emotion: "joyful", sound: "laugh" },
  sad: { name: "Sad", emotion: "sad", sound: "none" },
  sigh: { name: "Sad, with a sigh", emotion: "sad", sound: "sigh" },
  cry: { name: "Crying", emotion: "sad", sound: "cry" },
  afraid: { name: "Worried", emotion: "afraid", sound: "none" },
  unsure: { name: "Unsure", emotion: "unsure", sound: "none" },
  angry: { name: "Angry", emotion: "angry", sound: "none" },
  cold: { name: "Stern", emotion: "cold", sound: "none" },
  whisper: { name: "Whispering", emotion: "whisper", sound: "none" },
  shout: { name: "Shouting", emotion: "shout", sound: "none" },
} as const satisfies Record<string, { name: string } & Pick<Beat, "emotion" | "sound">>;
export type Feeling = keyof typeof feelings;
export const feelingIds = Object.keys(feelings) as [Feeling, ...Feeling[]];
/** A pair with no name of its own, such as a worried sigh, goes by its feeling. */
export const feelingOf = (beat: Pick<Beat, "emotion" | "sound">): Feeling =>
  feelingIds.find((id) => feelings[id].emotion === beat.emotion && feelings[id].sound === beat.sound) ?? feelingIds.find((id) => feelings[id].emotion === beat.emotion)!;

/** The language of a message, going by its letters. Hindi and Marathi share theirs, and English letters can spell any language, so those are only a guess: `sure` is false. */
export function guess(text: string): { language: Language; sure: boolean } | null {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (!letters.length) return null;
  const share = (language: Language) => letters.filter((l) => languages[language].script.test(l)).length / letters.length;
  const best = languageCodes.map((language) => ({ language, share: share(language) })).sort((a, b) => b.share - a.share)[0];
  if (best.share < 0.5) return null;
  // An English word here and there is how people write, and the voice reads it well.
  return { language: best.language, sure: best.share >= 0.6 && !["en-IN", "hi-IN", "mr-IN"].includes(best.language) };
}
