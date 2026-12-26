import type { Metadata } from "next";
import { connection } from "next/server";
import { callSeconds, canRehearse } from "../../lib/rehearse.ts";
import { Shell } from "../studio/shell";
import { Rehearse } from "./rehearse";

export const metadata: Metadata = {
  title: "Rehearse | Prabhav",
  description: "Say your lines aloud, and an AI scene partner answers in character, in 11 languages.",
};

export default async function Page() {
  await connection();
  return <Shell here="rehearse"><Rehearse open={canRehearse()} seconds={callSeconds} /></Shell>;
}
