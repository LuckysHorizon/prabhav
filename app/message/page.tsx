import type { Metadata } from "next";
import { Shell } from "../studio/shell";
import { Message } from "./message";
import "./message.css";

export const metadata: Metadata = {
  title: "Voice message | Prabhav",
  description: "Write a message and send it as a voice that means it. Pick a voice or use your own, in 11 Indian languages, then share it on WhatsApp or anywhere.",
};

export default function Page() {
  return <Shell here="message"><Message /></Shell>;
}
