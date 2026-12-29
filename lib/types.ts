import { z } from "zod";
import { moodIds, placeIds } from "./places.ts";

/** Every language Sarvam's voices speak. */
export const languages = {
  "te-IN": { name: "Telugu", own: "తెలుగు", html: "te", font: "telugu", script: /\p{Script=Telugu}/u },
  "hi-IN": { name: "Hindi", own: "हिन्दी", html: "hi", font: "devanagari", script: /\p{Script=Devanagari}/u },
  "ta-IN": { name: "Tamil", own: "தமிழ்", html: "ta", font: "tamil", script: /\p{Script=Tamil}/u },
  "en-IN": { name: "Indian English", own: "English", html: "en", font: "latin", script: /\p{Script=Latin}/u },
  "bn-IN": { name: "Bengali", own: "বাংলা", html: "bn", font: "bangla", script: /\p{Script=Bengali}/u },
  "mr-IN": { name: "Marathi", own: "मराठी", html: "mr", font: "devanagari", script: /\p{Script=Devanagari}/u },
  "gu-IN": { name: "Gujarati", own: "ગુજરાતી", html: "gu", font: "gujarati", script: /\p{Script=Gujarati}/u },
  "kn-IN": { name: "Kannada", own: "ಕನ್ನಡ", html: "kn", font: "kannada", script: /\p{Script=Kannada}/u },
  "ml-IN": { name: "Malayalam", own: "മലയാളം", html: "ml", font: "malayalam", script: /\p{Script=Malayalam}/u },
  "pa-IN": { name: "Punjabi", own: "ਪੰਜਾਬੀ", html: "pa", font: "gurmukhi", script: /\p{Script=Gurmukhi}/u },
  // Sarvam's code for Odia is od-IN on every service we use.
  "od-IN": { name: "Odia", own: "ଓଡ଼ିଆ", html: "or", font: "odia", script: /\p{Script=Oriya}/u },
} as const;

/** Letters that captions can be drawn in, though no voice reads them yet. */
const lettersOnly = {
  "ur-IN": { font: "arabic", script: /\p{Script=Arabic}/u },
  // Kashmiri has vowel marks that only the Nastaliq typeface draws.
  "ks-IN": { font: "nastaliq", script: /\p{Script=Arabic}/u },
  "mni-IN": { font: "meetei", script: /\p{Script=Meetei_Mayek}/u },
  "sat-IN": { font: "olchiki", script: /\p{Script=Ol_Chiki}/u },
} as const;
export const drawings = { ...languages, ...lettersOnly } as const;
/** What a caption is lettered in. */
export type Drawn = keyof typeof drawings;
/** Read from right to left. */
export const leftward = (language: Drawn) => language === "ur-IN" || language === "ks-IN";

/** Languages for captions only. No voice speaks them yet. `drawn` says whose letters they use. */
export const captionOnly = {
  "as-IN": { name: "Assamese", own: "অসমীয়া", html: "as", drawn: "bn-IN" },
  "brx-IN": { name: "Bodo", own: "बड़ो", html: "brx", drawn: "hi-IN" },
  "doi-IN": { name: "Dogri", own: "डोगरी", html: "doi", drawn: "hi-IN" },
  "kok-IN": { name: "Konkani", own: "कोंकणी", html: "kok", drawn: "hi-IN" },
  "ks-IN": { name: "Kashmiri", own: "کٲشُر", html: "ks", drawn: "ks-IN" },
  "mai-IN": { name: "Maithili", own: "मैथिली", html: "mai", drawn: "hi-IN" },
  "mni-IN": { name: "Manipuri", own: "ꯃꯩꯇꯩꯂꯣꯟ", html: "mni", drawn: "mni-IN" },
  "ne-IN": { name: "Nepali", own: "नेपाली", html: "ne", drawn: "hi-IN" },
  "sa-IN": { name: "Sanskrit", own: "संस्कृतम्", html: "sa", drawn: "hi-IN" },
  "sat-IN": { name: "Santali", own: "ᱥᱟᱱᱛᱟᱲᱤ", html: "sat", drawn: "sat-IN" },
  // Sarvam Translate writes Sindhi in Devanagari.
  "sd-IN": { name: "Sindhi", own: "सिन्धी", html: "sd", drawn: "hi-IN" },
  "ur-IN": { name: "Urdu", own: "اردو", html: "ur", drawn: "ur-IN" },
} as const satisfies Record<string, { name: string; own: string; html: string; drawn: Drawn }>;
export type CaptionOnly = keyof typeof captionOnly;
export const captionOnlyCodes = Object.keys(captionOnly) as [CaptionOnly, ...CaptionOnly[]];

export type Language = keyof typeof languages;
export const languageCodes = Object.keys(languages) as [Language, ...Language[]];

/** Each draft uses a different one, so the three takes are a real choice. */
export const techniques = {
  wordplay: "One word turns on its own sound or second meaning.",
  reversal: "The speaker takes the other person's threat, word or logic and turns it back on them.",
  understatement: "Something enormous is said as if it were small.",
  politeness: "Perfect courtesy carries the danger or the hurt.",
  counting: "A number, a time or a debt does the work.",
  image: "One concrete everyday object or action stands for the whole conflict.",
  silence: "The line stops early. What is left unsaid lands hardest.",
  confession: "The speaker admits something true that changes the power in the room.",
} as const;

export type Technique = keyof typeof techniques;
export const techniqueIds = Object.keys(techniques) as [Technique, ...Technique[]];

/** Our words for a delivery. voice.ts turns them into what the model understands. */
export const emotions = ["cold", "warm", "joyful", "sad", "angry", "afraid", "unsure", "whisper", "shout"] as const;
/** Calm is for voice messages: plain news said plainly. A film line is never offered it, or it would only be read. */
export type Emotion = (typeof emotions)[number] | "calm";

export const sounds = ["none", "laugh", "cry", "sigh"] as const;
export type CueSound = typeof sounds[number];
/** How the whole line is played: held back, natural, or tumbling out. */
export const deliveries = ["held", "open", "rush"] as const;
export type Delivery = (typeof deliveries)[number];

export const beat = z.object({
  text: z.string().min(1).max(300),
  /** The same words, punctuated for the actor. */
  acted: z.string().min(1).max(340),
  emotion: z.enum([...emotions, "calm"]),
  sound: z.enum(sounds),
});
export type Beat = z.infer<typeof beat>;

export const sceneInput = z.object({
  scene: z.string().trim().min(8, "Tell me a little more about the scene.").max(4000, "This scene is too long. Keep it under 4,000 characters."),
  language: z.enum(languageCodes),
  speaker: z.enum(["man", "woman"]),
  /** Where the character is from, which decides how they talk. */
  place: z.enum(placeIds).default("everyday"),
  mood: z.enum(moodIds).default("any"),
  /** How we understood the scene, once the writer has seen it and had a chance to correct it. */
  reading: z.object({ who: z.string().trim().max(200), to: z.string().trim().max(200), turn: z.string().trim().max(300) }).optional(),
  /** What the writer told us when we asked. */
  answers: z.array(z.object({ question: z.string().max(300), answer: z.string().trim().min(1).max(400) })).max(3).default([]),
});
export type SceneInput = z.infer<typeof sceneInput>;
export type Reading = NonNullable<SceneInput["reading"]>;

export const take = z.object({
  id: z.string().max(40),
  language: z.enum(languageCodes),
  speaker: z.enum(["man", "woman"]),
  technique: z.enum(techniqueIds),
  /** Up to 900 characters, for the voice of a whole Short. */
  text: z.string().min(1).max(900),
  meaning: z.string().max(600),
  note: z.string().max(300),
  delivery: z.enum(deliveries),
  beats: z.array(beat).min(1).max(8),
  signature: z.string().max(100),
});
export type Take = z.infer<typeof take>;

/** A line that has been written and chosen, but not yet directed for an actor. */
export const draft = take.pick({ language: true, speaker: true, technique: true, text: true, signature: true });
export type Draft = z.infer<typeof draft>;

/** Ways to change a line. "carry" takes it to another language. */
export const changes = ["intense", "shorter", "local", "surprising", "carry"] as const;
export type Change = (typeof changes)[number];

export type Question = { ask: string; choices: string[]; language: Language; signature: string };

/** What /api/takes sends, one JSON object per line. */
export type TakesEvent =
  | { step: "writing" | "choosing" | "directing" }
  | { takes: Take[]; more: Draft[] }
  | { error: string };

export type ScannedScene = {
  title: string;
  /** Who is there and what happens, in the script's own language. */
  story: string;
  people: { name: string; who: "man" | "woman" | "unknown" }[];
  lines: { by: string; text: string }[];
};
export type Scan = { language: Language; scenes: ScannedScene[]; text: string; pages: number; skipped: number };

/** What /api/scan sends, one JSON object per line. */
export type ScanEvent = { step: "reading" | "finding" } | { scan: Scan } | { error: string };
