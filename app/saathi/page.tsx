import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { ready } from "../../lib/store.ts";
import "../studio/studio.css";
import "../studio/look.css";
import "../studio/glass.css";
import "../studio/finish.css";
import { HelpButton, ToolsButton, Ways } from "../ways";
import { Tour } from "../tour";
import { Saathi } from "./saathi";
import "./saathi.css";

export const metadata: Metadata = {
  title: "Saathi, the voice guide | Prabhav",
  description: "Tap once, then just talk. Saathi opens your videos when you ask, tells you what your video shows, answers questions about it and adds spoken descriptions, in 11 Indian languages.",
  manifest: "/saathi.webmanifest",
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function Page() {
  return (
    <main className="studio s-page">
      <header className="s-bar"><Link className="name" href="/" aria-label="Prabhav, home">Prabhav</Link><div className="ways-end"><ToolsButton here="saathi" /><HelpButton /></div></header>
      <Ways here="saathi" />
      {/* After Saathi itself, so its one button always comes first. */}
      {ready() ? <><Saathi /><Tour here="saathi" /></> : <p className="opening">Saathi opens soon.</p>}
    </main>
  );
}
