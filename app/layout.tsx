import type { Metadata, Viewport } from "next";
import {
  Anek_Bangla,
  Anek_Devanagari,
  Anek_Gujarati,
  Anek_Gurmukhi,
  Anek_Kannada,
  Anek_Latin,
  Anek_Malayalam,
  Anek_Odia,
  Anek_Tamil,
  Anek_Telugu,
  Instrument_Sans,
  Noto_Nastaliq_Urdu,
  Noto_Sans_Arabic,
  Noto_Sans_Meetei_Mayek,
  Noto_Sans_Ol_Chiki,
} from "next/font/google";
import { Voice } from "./voice/voice.tsx";
import "./globals.css";

/** English on every page. Anek keeps the Indian scripts, the logo and the lines that are performed, which need its many widths. */
const ui = Instrument_Sans({ subsets: ["latin"], variable: "--font-ui" });
const latin = Anek_Latin({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-latin",
});
const telugu = Anek_Telugu({
  subsets: ["telugu"],
  axes: ["wdth"],
  variable: "--font-telugu",
});
const devanagari = Anek_Devanagari({
  subsets: ["devanagari"],
  axes: ["wdth"],
  variable: "--font-devanagari",
  preload: false,
});
const tamil = Anek_Tamil({
  subsets: ["tamil"],
  axes: ["wdth"],
  variable: "--font-tamil",
  preload: false,
});
const bangla = Anek_Bangla({
  subsets: ["bengali"],
  axes: ["wdth"],
  variable: "--font-bangla",
  preload: false,
});
const gujarati = Anek_Gujarati({
  subsets: ["gujarati"],
  axes: ["wdth"],
  variable: "--font-gujarati",
  preload: false,
});
const gurmukhi = Anek_Gurmukhi({
  subsets: ["gurmukhi"],
  axes: ["wdth"],
  variable: "--font-gurmukhi",
  preload: false,
});
const kannada = Anek_Kannada({
  subsets: ["kannada"],
  axes: ["wdth"],
  variable: "--font-kannada",
  preload: false,
});
const malayalam = Anek_Malayalam({
  subsets: ["malayalam"],
  axes: ["wdth"],
  variable: "--font-malayalam",
  preload: false,
});
const odia = Anek_Odia({
  subsets: ["oriya"],
  axes: ["wdth"],
  variable: "--font-odia",
  preload: false,
});
// For captions in Urdu, Kashmiri, Manipuri and Santali. Only fetched when one is on screen.
const arabic = Noto_Sans_Arabic({ subsets: ["arabic"], variable: "--font-arabic", preload: false, adjustFontFallback: false });
const nastaliq = Noto_Nastaliq_Urdu({ subsets: ["arabic"], variable: "--font-nastaliq", preload: false, adjustFontFallback: false });
const meetei = Noto_Sans_Meetei_Mayek({ subsets: ["meetei-mayek"], variable: "--font-meetei", preload: false, adjustFontFallback: false });
const olchiki = Noto_Sans_Ol_Chiki({ subsets: ["ol-chiki"], variable: "--font-olchiki", preload: false, adjustFontFallback: false });
const fonts = [ui, latin, telugu, devanagari, tamil, bangla, gujarati, gurmukhi, kannada, malayalam, odia, arabic, nastaliq, meetei, olchiki];

const title = "Prabhav: the creator studio that speaks your language";
const description =
  "Edit videos, make Shorts, write film dialogue and give a video a new voice, in 11 languages and even in your own voice. Built on Sarvam AI.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website" },
  twitter: { card: "summary", title, description },
};

export const viewport: Viewport = { themeColor: "#8FA6D6" };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en" data-scroll-behavior="smooth"
      className={fonts.map((f) => f.variable).join(" ")}
    >
      <body>{children}<Voice /></body>
    </html>
  );
}
