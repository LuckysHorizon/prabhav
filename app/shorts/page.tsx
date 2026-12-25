import type { Metadata } from "next";
import { Shell } from "../studio/shell";
import { Maker } from "./maker";
import "./shorts.css";

export const metadata: Metadata = {
  title: "Shorts | Prabhav",
  description: "Drop in your clips and pick a template. Prabhav chooses the shots, writes the words, voices them and cuts the Short.",
};

export default function Page() {
  return <Shell here="shorts"><Maker /></Shell>;
}
