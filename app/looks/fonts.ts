import {
  Anton, Bebas_Neue, Hind, Hind_Guntur, Hind_Madurai, Hind_Siliguri, Hind_Vadodara, Inter, Manjari, Montserrat, Mukta, Mukta_Mahee, Mukta_Malar, Mukta_Vaani,
  Noto_Sans, Noto_Sans_Bengali, Noto_Sans_Devanagari, Noto_Sans_Gujarati, Noto_Sans_Gurmukhi, Noto_Sans_Kannada, Noto_Sans_Malayalam, Noto_Sans_Oriya, Noto_Sans_Tamil, Noto_Sans_Telugu,
  Poppins, Teko, Tiro_Bangla, Tiro_Devanagari_Hindi, Tiro_Devanagari_Marathi, Tiro_Gurmukhi, Tiro_Kannada, Tiro_Tamil, Tiro_Telugu,
} from "next/font/google";
import type { Font } from "../../lib/editor.ts";
import type { Drawn } from "../../lib/types.ts";
import { family } from "../studio/film.ts";
import { round } from "./faces.ts";

// Open-source typefaces, kept on our own server by Next. Each one is only fetched when words on screen use it.
const poppins = Poppins({ weight: "700", subsets: ["latin", "devanagari"], preload: false, adjustFontFallback: false });
const montserrat = Montserrat({ subsets: ["latin"], preload: false, adjustFontFallback: false });
const inter = Inter({ subsets: ["latin"], preload: false, adjustFontFallback: false });
const bebas = Bebas_Neue({ weight: "400", subsets: ["latin"], preload: false, adjustFontFallback: false });
const anton = Anton({ weight: "400", subsets: ["latin"], preload: false, adjustFontFallback: false });
const teko = Teko({ subsets: ["latin", "devanagari"], preload: false, adjustFontFallback: false });
const manjari = Manjari({ weight: "700", subsets: ["latin", "malayalam"], preload: false, adjustFontFallback: false });

const hind = Hind({ weight: "700", subsets: ["latin", "devanagari"], preload: false, adjustFontFallback: false });
const hindTe = Hind_Guntur({ weight: "700", subsets: ["latin", "telugu"], preload: false, adjustFontFallback: false });
const hindTa = Hind_Madurai({ weight: "700", subsets: ["latin", "tamil"], preload: false, adjustFontFallback: false });
const hindBn = Hind_Siliguri({ weight: "700", subsets: ["latin", "bengali"], preload: false, adjustFontFallback: false });
const hindGu = Hind_Vadodara({ weight: "700", subsets: ["latin", "gujarati"], preload: false, adjustFontFallback: false });

const mukta = Mukta({ weight: "800", subsets: ["latin", "devanagari"], preload: false, adjustFontFallback: false });
const muktaGu = Mukta_Vaani({ weight: "800", subsets: ["latin", "gujarati"], preload: false, adjustFontFallback: false });
const muktaPa = Mukta_Mahee({ weight: "800", subsets: ["latin", "gurmukhi"], preload: false, adjustFontFallback: false });
const muktaTa = Mukta_Malar({ weight: "800", subsets: ["latin", "tamil"], preload: false, adjustFontFallback: false });

const noto = Noto_Sans({ subsets: ["latin"], preload: false, adjustFontFallback: false });
const notoTe = Noto_Sans_Telugu({ subsets: ["telugu"], preload: false, adjustFontFallback: false });
const notoHi = Noto_Sans_Devanagari({ subsets: ["devanagari"], preload: false, adjustFontFallback: false });
const notoTa = Noto_Sans_Tamil({ subsets: ["tamil"], preload: false, adjustFontFallback: false });
const notoBn = Noto_Sans_Bengali({ subsets: ["bengali"], preload: false, adjustFontFallback: false });
const notoGu = Noto_Sans_Gujarati({ subsets: ["gujarati"], preload: false, adjustFontFallback: false });
const notoPa = Noto_Sans_Gurmukhi({ subsets: ["gurmukhi"], preload: false, adjustFontFallback: false });
const notoKn = Noto_Sans_Kannada({ subsets: ["kannada"], preload: false, adjustFontFallback: false });
const notoMl = Noto_Sans_Malayalam({ subsets: ["malayalam"], preload: false, adjustFontFallback: false });
const notoOd = Noto_Sans_Oriya({ subsets: ["oriya"], preload: false, adjustFontFallback: false });

const tiroHi = Tiro_Devanagari_Hindi({ weight: "400", subsets: ["latin", "devanagari"], preload: false, adjustFontFallback: false });
const tiroMr = Tiro_Devanagari_Marathi({ weight: "400", subsets: ["latin", "devanagari"], preload: false, adjustFontFallback: false });
const tiroTe = Tiro_Telugu({ weight: "400", subsets: ["latin", "telugu"], preload: false, adjustFontFallback: false });
const tiroTa = Tiro_Tamil({ weight: "400", subsets: ["latin", "tamil"], preload: false, adjustFontFallback: false });
const tiroBn = Tiro_Bangla({ weight: "400", subsets: ["latin", "bengali"], preload: false, adjustFontFallback: false });
const tiroKn = Tiro_Kannada({ weight: "400", subsets: ["latin", "kannada"], preload: false, adjustFontFallback: false });
const tiroPa = Tiro_Gurmukhi({ weight: "400", subsets: ["latin", "gurmukhi"], preload: false, adjustFontFallback: false });

type Cut = { style: { fontFamily: string } };
/** A typeface people know by name, and how it's drawn for each language it has. The app's own has all of them. */
const shelf: Record<Font, { name: string; weight: number; for?: Partial<Record<Drawn, Cut>> }> = {
  anek: { name: "Anek", weight: 700 },
  poppins: { name: "Poppins", weight: 700, for: { "en-IN": poppins, "hi-IN": poppins, "mr-IN": poppins } },
  montserrat: { name: "Montserrat", weight: 800, for: { "en-IN": montserrat } },
  inter: { name: "Inter", weight: 700, for: { "en-IN": inter } },
  hind: { name: "Hind", weight: 700, for: { "en-IN": hind, "hi-IN": hind, "mr-IN": hind, "te-IN": hindTe, "ta-IN": hindTa, "bn-IN": hindBn, "gu-IN": hindGu } },
  mukta: { name: "Mukta", weight: 800, for: { "en-IN": mukta, "hi-IN": mukta, "mr-IN": mukta, "gu-IN": muktaGu, "pa-IN": muktaPa, "ta-IN": muktaTa } },
  baloo: { name: "Baloo", weight: 800, for: Object.fromEntries(Object.entries(round).filter(([, cut]) => cut.style.fontFamily)) },
  noto: { name: "Noto Sans", weight: 700, for: { "en-IN": noto, "te-IN": notoTe, "hi-IN": notoHi, "mr-IN": notoHi, "ta-IN": notoTa, "bn-IN": notoBn, "gu-IN": notoGu, "pa-IN": notoPa, "kn-IN": notoKn, "ml-IN": notoMl, "od-IN": notoOd } },
  tiro: { name: "Tiro", weight: 400, for: { "en-IN": tiroHi, "hi-IN": tiroHi, "mr-IN": tiroMr, "te-IN": tiroTe, "ta-IN": tiroTa, "bn-IN": tiroBn, "kn-IN": tiroKn, "pa-IN": tiroPa } },
  teko: { name: "Teko", weight: 600, for: { "en-IN": teko, "hi-IN": teko, "mr-IN": teko } },
  bebas: { name: "Bebas Neue", weight: 400, for: { "en-IN": bebas } },
  anton: { name: "Anton", weight: 400, for: { "en-IN": anton } },
  manjari: { name: "Manjari", weight: 700, for: { "ml-IN": manjari } },
};

/** The chosen typeface for a language, or nothing when it doesn't have that language's letters. */
export function chosen(font: Font | undefined, language: Drawn): { weight: number; family: string } | undefined {
  if (!font) return;
  const { weight, for: cuts } = shelf[font], cut = cuts?.[language];
  return cuts ? cut && { weight, family: `${cut.style.fontFamily}, ${family(language)}` } : { weight, family: family(language) };
}
/** The typefaces that can write a language. */
export const fontsFor = (language: Drawn) => (Object.keys(shelf) as Font[]).filter((id) => !shelf[id].for || shelf[id].for[language]).map((id) => ({ id, name: shelf[id].name }));
