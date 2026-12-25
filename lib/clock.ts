import type { Language } from "./types.ts";

/** Hours as people say them, from 1 to 12, and the same hours with "half past". Models often get these wrong. */
const hours: Record<Language, { whole: string[]; half: string[] }> = {
  "te-IN": {
    whole: ["ఒంటిగంట", "రెండు గంటలు", "మూడు గంటలు", "నాలుగు గంటలు", "ఐదు గంటలు", "ఆరు గంటలు", "ఏడు గంటలు", "ఎనిమిది గంటలు", "తొమ్మిది గంటలు", "పది గంటలు", "పదకొండు గంటలు", "పన్నెండు గంటలు"],
    half: ["ఒకటిన్నర", "రెండున్నర", "మూడున్నర", "నాలుగున్నర", "ఐదున్నర", "ఆరున్నర", "ఏడున్నర", "ఎనిమిదిన్నర", "తొమ్మిదిన్నర", "పదిన్నర", "పదకొండున్నర", "పన్నెండున్నర"],
  },
  "hi-IN": {
    whole: ["एक बजे", "दो बजे", "तीन बजे", "चार बजे", "पाँच बजे", "छह बजे", "सात बजे", "आठ बजे", "नौ बजे", "दस बजे", "ग्यारह बजे", "बारह बजे"],
    half: ["डेढ़ बजे", "ढाई बजे", "साढ़े तीन बजे", "साढ़े चार बजे", "साढ़े पाँच बजे", "साढ़े छह बजे", "साढ़े सात बजे", "साढ़े आठ बजे", "साढ़े नौ बजे", "साढ़े दस बजे", "साढ़े ग्यारह बजे", "साढ़े बारह बजे"],
  },
  "ta-IN": {
    whole: ["ஒரு மணி", "ரெண்டு மணி", "மூணு மணி", "நாலு மணி", "அஞ்சு மணி", "ஆறு மணி", "ஏழு மணி", "எட்டு மணி", "ஒன்பது மணி", "பத்து மணி", "பதினோரு மணி", "பன்னிரண்டு மணி"],
    half: ["ஒன்றரை மணி", "ரெண்டரை மணி", "மூணரை மணி", "நாலரை மணி", "அஞ்சரை மணி", "ஆறரை மணி", "ஏழரை மணி", "எட்டரை மணி", "ஒன்பதரை மணி", "பத்தரை மணி", "பதினொன்றரை மணி", "பன்னிரண்டரை மணி"],
  },
  "en-IN": {
    whole: ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"].map((h) => `${h} o'clock`),
    half: ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"].map((h) => `${h} thirty`),
  },
};

const found = (text: string) =>
  [...text.matchAll(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b(?!\s*(?:lakh|crore|km|kg|%))|\b(1[0-2]|[1-9])\s*(?=[ap]\.?m\b)/giu)]
    .map((m) => ({ said: m[0].trim(), hour: (Number(m[1] ?? m[3]) + 11) % 12, minute: Number(m[2] ?? 0) }));

/** The exact words for whole and half hours written in figures. */
export function clockWords(text: string, language: Language): string {
  const rows = found(text).flatMap(({ said, hour, minute }) =>
    minute === 0 ? [`${said} = ${hours[language].whole[hour]}`] : minute === 30 ? [`${said} = ${hours[language].half[hour]}`] : []);
  return rows.length ? `Say these times with exactly these words, adding only the ending the sentence needs: ${[...new Set(rows)].join("; ")}.` : "";
}

const quarters: Record<Language, RegExp> = {
  "te-IN": /పావు/u, "hi-IN": /सवा\s|पौने/u, "ta-IN": /முக்கால்|காலே/u, "en-IN": /\bquarter (?:past|to)\b/iu,
};
/** True when a line says "quarter past" or "quarter to" and nobody mentioned one. */
export const strayQuarter = (line: string, source: string, language: Language) =>
  quarters[language].test(line) && !quarters[language].test(source) && !/quarter/i.test(source) && !found(source).some((t) => t.minute === 15 || t.minute === 45);
