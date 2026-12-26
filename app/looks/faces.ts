import {
  Baloo_2, Baloo_Bhai_2, Baloo_Bhaijaan_2, Baloo_Bhaina_2, Baloo_Chettan_2, Baloo_Da_2, Baloo_Paaji_2, Baloo_Tamma_2, Baloo_Tammudu_2, Baloo_Thambi_2,
  Noto_Serif, Noto_Serif_Bengali, Noto_Serif_Devanagari, Noto_Serif_Gujarati, Noto_Serif_Gurmukhi, Noto_Serif_Kannada, Noto_Serif_Malayalam,
  Noto_Serif_Oriya, Noto_Serif_Tamil, Noto_Serif_Telugu, Ramabhadra,
} from "next/font/google";
import type { Drawn } from "../../lib/types.ts";
import { family } from "../studio/film.ts";

// Kept on our own server by Next, and only fetched when a caption uses them.
const poster = Ramabhadra({ weight: "400", subsets: ["telugu"], preload: false });

const roundTe = Baloo_Tammudu_2({ subsets: ["telugu"], preload: false });
const roundHi = Baloo_2({ subsets: ["devanagari"], preload: false });
const roundTa = Baloo_Thambi_2({ subsets: ["tamil"], preload: false });
const roundBn = Baloo_Da_2({ subsets: ["bengali"], preload: false });
const roundGu = Baloo_Bhai_2({ subsets: ["gujarati"], preload: false });
const roundPa = Baloo_Paaji_2({ subsets: ["gurmukhi"], preload: false });
const roundKn = Baloo_Tamma_2({ subsets: ["kannada"], preload: false });
const roundMl = Baloo_Chettan_2({ subsets: ["malayalam"], preload: false });
const roundUr = Baloo_Bhaijaan_2({ subsets: ["arabic"], preload: false });
const roundOd = Baloo_Bhaina_2({ subsets: ["oriya"], preload: false });

const bookTe = Noto_Serif_Telugu({ subsets: ["telugu"], preload: false });
const bookHi = Noto_Serif_Devanagari({ subsets: ["devanagari"], preload: false });
const bookTa = Noto_Serif_Tamil({ subsets: ["tamil"], preload: false });
const bookBn = Noto_Serif_Bengali({ subsets: ["bengali"], preload: false });
const bookGu = Noto_Serif_Gujarati({ subsets: ["gujarati"], preload: false });
const bookPa = Noto_Serif_Gurmukhi({ subsets: ["gurmukhi"], preload: false });
const bookKn = Noto_Serif_Kannada({ subsets: ["kannada"], preload: false });
const bookMl = Noto_Serif_Malayalam({ subsets: ["malayalam"], preload: false });
const bookOd = Noto_Serif_Oriya({ subsets: ["oriya"], preload: false });
const bookEn = Noto_Serif({ subsets: ["latin"], preload: false });

/** Scripts with one good typeface use it for every style. */
const same = { style: { fontFamily: "" } };
export const round: Record<Drawn, { style: { fontFamily: string } }> = {
  "te-IN": roundTe, "hi-IN": roundHi, "mr-IN": roundHi, "en-IN": roundHi, "ta-IN": roundTa, "bn-IN": roundBn, "gu-IN": roundGu, "pa-IN": roundPa, "kn-IN": roundKn, "ml-IN": roundMl, "od-IN": roundOd, "ur-IN": roundUr, "ks-IN": same, "mni-IN": same, "sat-IN": same,
};
const book: typeof round = {
  "te-IN": bookTe, "hi-IN": bookHi, "mr-IN": bookHi, "en-IN": bookEn, "ta-IN": bookTa, "bn-IN": bookBn, "gu-IN": bookGu, "pa-IN": bookPa, "kn-IN": bookKn, "ml-IN": bookMl, "od-IN": bookOd, "ur-IN": same, "ks-IN": same, "mni-IN": same, "sat-IN": same,
};

export type Face = "poster" | "round" | "book";
/** The typeface for a language, with its weight. Ramabhadra is drawn like Telugu film posters. Other scripts use the heaviest Anek for that. */
export function faceOf(face: Face, language: Drawn): { weight: number; family: string } {
  if (face === "poster") return language === "te-IN" ? { weight: 400, family: `${poster.style.fontFamily}, ${family(language)}` } : { weight: 800, family: family(language) };
  // Urdu is best loved in the slanting hand that Kashmiri always uses here.
  if (face === "book" && language === "ur-IN") language = "ks-IN";
  return { weight: face === "round" ? 800 : 700, family: [(face === "round" ? round : book)[language].style.fontFamily, family(language)].filter(Boolean).join(", ") };
}
