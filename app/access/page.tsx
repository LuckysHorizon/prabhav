import type { Metadata } from "next";
import { Shell } from "../studio/shell";
import { Access } from "./access";
import "../shorts/shorts.css";
import "../revoice/revoice.css";
import "../describe/describe.css";
import "./access.css";

export const metadata: Metadata = {
  title: "Access agent | Prabhav",
  description: "An agent checks your video for people who can't hear it or can't see it, and adds the captions and descriptions that are missing. The video never leaves your device.",
};

export default function Page() {
  return <Shell here="access"><Access /></Shell>;
}
