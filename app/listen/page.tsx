import type { Metadata } from "next";
import { Listen } from "./listen.tsx";
import "../studio/studio.css";
import "./listen.css";

/** Only for our feedback on the voice, and reached only by its link. So it has no menu, no tools and no Saathi button. */
export const metadata: Metadata = { title: "Voice feedback for Sarvam", description: "Two recordings: one at its best, and one that went wrong.", robots: { index: false, follow: false } };

export default function Page() { return <div className="studio"><div className="glow" aria-hidden="true" /><main id="main"><Listen /></main></div>; }
