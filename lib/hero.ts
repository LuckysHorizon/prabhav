import type { Beat, Emotion, Language } from "./types.ts";

/** The dialogues at the top of the home page: one for each language and delivery. Written for this page. */
export const heroDeliveries = ["whisper", "cold", "shout"] as const;
export type HeroDelivery = (typeof heroDeliveries)[number];
/** `at` is when the second row starts in the recording, and how long the recording lasts, in seconds. */
export type HeroLine = { rows: [string, string]; en: string; at: [number, number] };

/** The order the page goes through them. */
export const heroLanguages = ["te-IN", "hi-IN", "en-IN", "ta-IN"] as const satisfies readonly Language[];

export type HeroLanguage = (typeof heroLanguages)[number];

export const heroLines: Record<HeroLanguage, Record<HeroDelivery, HeroLine>> = {
  "te-IN": {
    whisper: { rows: ["దీపం ఆర్పకు...", "చీకటికి నేనంటే ఇష్టం."], en: "Don’t put out the lamp. The dark is fond of me.", at: [1.86, 4.42] },
    cold: { rows: ["భయపడటం నాకు రాదు...", "భయపెట్టడం నీకు చేతకాదు."], en: "I don’t know how to fear. You don’t know how to cause it.", at: [2.23, 4.78] },
    shout: { rows: ["గేటు మూస్తే ఆగుతానా?", "గోడే దారి ఇస్తుంది!"], en: "You think a gate will stop me? The wall itself will make way!", at: [2.81, 4.69] },
  },
  "hi-IN": {
    whisper: { rows: ["धीरे बोल...", "तेरी मौत सो रही है।"], en: "Speak softly. Your death is asleep.", at: [1.4, 3.45] },
    cold: { rows: ["वक़्त तेरा था...", "घड़ी मेरी है।"], en: "The time was yours. The watch is mine.", at: [2.28, 3.8] },
    shout: { rows: ["गिनती तू शुरू कर...", "ख़त्म मैं करूँगा!"], en: "You start the count. I’ll finish it!", at: [1.59, 2.84] },
  },
  "en-IN": {
    whisper: { rows: ["Don’t scream.", "The walls work for me."], en: "", at: [1.57, 3.49] },
    cold: { rows: ["Keep the gun.", "You’ll need something to hold."], en: "", at: [1.6, 4.21] },
    shout: { rows: ["Call every man you have!", "I don’t come twice!"], en: "", at: [2.06, 3.65] },
  },
  "ta-IN": {
    whisper: { rows: ["திரும்பிப் பாக்காத...", "அது உன் நிழல் இல்ல."], en: "Don’t turn around. That isn’t your shadow.", at: [2.01, 4.1] },
    cold: { rows: ["மன்னிப்பு கேளு, தர்றேன்...", "நேரம் மட்டும் கேக்காத."], en: "Ask for mercy and I’ll give it. Just don’t ask for time.", at: [2.9, 4.51] },
    shout: { rows: ["புயல் சொல்லிட்டு வரும்...", "நான் வந்துட்டு சொல்வேன்!"], en: "A storm warns you, then comes. I come, then I tell you!", at: [1.86, 3.75] },
  },
};

const emotion: Record<HeroDelivery, Emotion> = { whisper: "whisper", cold: "cold", shout: "shout" };

export const heroBeats = (language: HeroLanguage, delivery: HeroDelivery): Beat[] =>
  heroLines[language][delivery].rows.map((row) => ({ text: row, acted: row.replaceAll("’", "'"), emotion: emotion[delivery], sound: "none" }));
export const heroPace = (delivery: HeroDelivery) => delivery === "shout" ? "open" as const : "held" as const;
