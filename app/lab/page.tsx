import Link from "next/link";
import { Lab, ReplayTour } from "./lab";
import { Tour } from "../tour.tsx";
import "./lab.css";
export const metadata = { title: "Voice Lab | Prabhav" };
export default function Page() {
  return <>
  <main className="vl" id="main">
    <nav><Link href="/">Prabhav</Link><ReplayTour /><Link href="/editor#sample">Try the editor</Link></nav>
    <header><h1>Can you hear the whisper?</h1>
    <p>One voice. Four sentences. Listen for the moment a whisper turns into speech.</p>
    <p className="vl-note">Pick a language and compare two recorded takes for free, or record a fresh pair with Sarvam&rsquo;s latest TTS model.</p></header>
    <Lab />
  </main>
  <Tour here="lab" />
  </>;
}
