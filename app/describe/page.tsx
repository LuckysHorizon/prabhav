import type { Metadata } from "next";
import { Shell } from "../studio/shell";
import { Describe } from "./describe";
import "../shorts/shorts.css";
import "../revoice/revoice.css";
import "./describe.css";

export const metadata: Metadata = {
  title: "Describe | Prabhav",
  description: "Give a video a voice that says what it shows, in any of 11 Indian languages, and ask about your own shot. The video never leaves your device.",
};

export default function Page() {
  return <Shell here="describe"><Describe /></Shell>;
}
