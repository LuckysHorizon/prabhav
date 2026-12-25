import type { Metadata } from "next";
import { Shell } from "../studio/shell";
import { Editor } from "./editor";
import "./editor.css";

export const metadata: Metadata = {
  title: "Video editor | Prabhav",
  description: "Cut, caption, voice and style a video on a timeline, or tell the agent what you want in your own language.",
};

export default function Page() {
  return <Shell here="editor"><Editor /></Shell>;
}
