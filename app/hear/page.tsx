import type { Metadata } from "next";
import { Shell } from "../studio/shell";
import { Hear } from "./hear.tsx";
import "../agents/agents.css";

export const metadata: Metadata = { title: "Hear a line | Prabhav", description: "Hear a line performed by an AI voice.", robots: { index: false } };

export default function Page() { return <Shell here="agents"><Hear /></Shell>; }
