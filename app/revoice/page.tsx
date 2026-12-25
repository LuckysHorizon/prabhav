import type { Metadata } from "next";
import { Shell } from "../studio/shell";
import { Recast } from "./recast";
import "../shorts/shorts.css";
import "./revoice.css";

export const metadata: Metadata = {
  title: "Re-voice | Prabhav",
  description: "Drop in a video and give it a new voice, in any of 11 Indian languages. The video never leaves your device.",
};

export default function Page() {
  return <Shell here="revoice"><Recast /></Shell>;
}
