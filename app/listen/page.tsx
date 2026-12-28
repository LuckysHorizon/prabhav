import type { Metadata } from "next";
import { Shell } from "../studio/shell";
import { Listen } from "./listen.tsx";
import "./listen.css";

/** Reached only by its link: a scene that shows the voice at its best, and one recording that went wrong. */
export const metadata: Metadata = { title: "A call to Nanna | Prabhav", description: "One Telugu phone call, performed by an AI voice.", robots: { index: false } };

export default function Page() { return <Shell here="agents"><Listen /></Shell>; }
