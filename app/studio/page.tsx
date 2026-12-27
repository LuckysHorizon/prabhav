import type { Metadata } from "next";
import { Shell } from "./shell";
import { Studio } from "./studio";

export const metadata: Metadata = {
  title: "Dialogue | Prabhav",
  description: "Describe a scene and hear three original lines, performed.",
};

export default function Page() {
  return <Shell here="studio"><Studio /></Shell>;
}
