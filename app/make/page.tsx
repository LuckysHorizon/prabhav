import type { Metadata } from "next";
import { Shell } from "../studio/shell";
import { Make } from "./make";
import "./make.css";

export const metadata: Metadata = {
  title: "Make my video | Prabhav",
  description: "Add what you filmed and get a finished video back: the quiet cut, captions on, a title, a cover and the words to post it with. No editing needed.",
};

export default function Page() {
  return <Shell here="make"><Make /></Shell>;
}
