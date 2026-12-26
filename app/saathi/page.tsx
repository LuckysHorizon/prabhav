import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { ready } from "../../lib/store.ts";
import "../studio/studio.css";
import { Saathi } from "./saathi";
import "./saathi.css";

export const metadata: Metadata = {
  title: "Saathi, the voice guide | Prabhav",
  description: "Tap anywhere and talk. Saathi tells you what your video shows, answers questions about it and adds spoken descriptions, in 11 Indian languages.",
  manifest: "/saathi.webmanifest",
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function Page() {
  return (
    <main className="studio s-page">
      <header className="s-bar"><Link className="name" href="/" aria-label="Prabhav, home">Prabhav</Link></header>
      {ready() ? <Saathi /> : <p className="opening">Saathi opens soon.</p>}
    </main>
  );
}
