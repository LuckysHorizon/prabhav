import type { Metadata, Viewport } from "next";
import {
  Anek_Devanagari,
  Anek_Latin,
  Anek_Tamil,
  Anek_Telugu,
} from "next/font/google";
import "./globals.css";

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

const title = "Prabhav: describe the moment, hear the dialogue";
const description =
  "A dialogue studio for Indian film writers. Describe a scene in your own language and hear original lines performed with emotion.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website" },
  twitter: { card: "summary", title, description },
};

export const viewport: Viewport = { themeColor: "#FF7A1A" };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${latin.variable} ${telugu.variable} ${devanagari.variable} ${tamil.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
