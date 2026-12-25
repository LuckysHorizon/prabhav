import type { Metadata } from "next";
import { Shell } from "../studio/shell";
import { Start } from "./start";
import "./shorts.css";

export const metadata: Metadata = {
  title: "Shorts | Prabhav",
  description: "Drop in your clips and pick a template, or bring one long video and get its best moments as Shorts, framed and captioned.",
};

export default function Page() {
  return <Shell here="shorts"><Start /></Shell>;
}
