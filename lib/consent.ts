import { randomInt } from "node:crypto";
import { seal, sealed } from "./sign.ts";
import { languageCodes, type Language } from "./types.ts";

/**
 * An actor lends their voice by saying so, in the same recording the voice is copied from.
 * Three words picked at random show that it was recorded now, not taken from a film.
 */
const scripts: Record<Language, { say: (words: string[]) => string; words: string[] }> = {
  "te-IN": {
    say: (w) => `ఇది నా సొంత గొంతు. ఈ సీన్ కోసం నా గొంతుకి AI కాపీ తయారు చేయడానికి నేను ఒప్పుకుంటున్నాను. నా మాటలు: ${w.join(", ")}. రండి, ఈ సీన్‌కి ప్రాణం పోద్దాం.`,
    words: ["గొడుగు", "నది", "దీపం", "కిటికీ", "మామిడి", "రైలు", "వర్షం", "ఏనుగు", "తలుపు", "చందమామ", "పడవ", "గంట"],
  },
  "hi-IN": {
    say: (w) => `यह मेरी अपनी आवाज़ है। मुझे मंज़ूर है कि इस सीन के लिए मेरी आवाज़ की AI कॉपी बनाई जाए। मेरे शब्द हैं: ${w.join(", ")}। चलिए, इस सीन में जान डालते हैं।`,
    words: ["छाता", "नदी", "दीपक", "खिड़की", "आम", "रेलगाड़ी", "बारिश", "हाथी", "दरवाज़ा", "चाँद", "नाव", "घंटी"],
  },
  "ta-IN": {
    say: (w) => `இது என்னோட சொந்த குரல். இந்த சீனுக்காக என் குரலோட AI காப்பி உருவாக்க நான் சம்மதிக்கிறேன். என் வார்த்தைகள்: ${w.join(", ")}. வாங்க, இந்த சீனுக்கு உயிர் கொடுப்போம்.`,
    words: ["குடை", "நதி", "விளக்கு", "ஜன்னல்", "மாம்பழம்", "ரயில்", "மழை", "யானை", "கதவு", "நிலா", "படகு", "மணி"],
  },
  "en-IN": {
    say: (w) => `This is my own voice. I agree to an AI copy of my voice being made for this scene. My words are ${w.join(", ")}. Come, let's bring this scene to life.`,
    words: ["umbrella", "river", "lamp", "window", "mango", "train", "rain", "elephant", "door", "moon", "boat", "bell"],
  },
};

/** What to read, and a ticket that proves we asked for exactly these words. "language.words.expiry.signature" */
export function invite(language: Language, now = Date.now()) {
  const left = scripts[language].words.map((_, i) => i);
  const picked = [0, 1, 2].map(() => left.splice(randomInt(left.length), 1)[0]).join("-");
  const until = now + 10 * 60_000;
  const { say, words } = scripts[language];
  return {
    text: say(picked.split("-").map((i) => words[Number(i)])),
    ticket: [language, picked, until, seal("consent", language, picked, until)].join("."),
  };
}

export function readTicket(ticket: string, now = Date.now()) {
  const [code = "", picked = "", until = "", signature = ""] = ticket.split(".");
  const language = languageCodes.find((l) => l === code);
  if (!language || !(Number(until) > now) || !sealed(signature, "consent", language, picked, Number(until))) return null;
  const { say, words } = scripts[language];
  const chosen = picked.split("-").map((i) => words[Number(i)]);
  return { language, words: chosen, text: say(chosen) };
}

const plain = (text: string) =>
  text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}
const near = (a: string, b: string) => distance(a, b) <= Math.floor(Math.max(a.length, b.length) / 4);

/** True when the recording really says the permission and all three words. Small mishearings are allowed. */
export function agrees(heard: string, asked: { words: string[]; text: string }) {
  const spoken = plain(heard).split(" ");
  const wanted = plain(asked.text).split(" ");
  // The random words are checked by themselves, so they don't count towards the sentence.
  const chosen = asked.words.map(plain);
  const sentence = wanted.filter((w) => !chosen.includes(w));
  const said = sentence.filter((w) => spoken.some((s) => near(s, w))).length;
  return chosen.every((w) => spoken.some((s) => near(s, w))) && said / sentence.length >= 0.7;
}
