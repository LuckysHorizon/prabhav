import Link from "next/link";
import { Lab } from "./lab";
import "./lab.css";
export const metadata = { title: "Voice Lab | Prabhav" };
export default function Page() {
  return <main className="vl" id="main">
    <nav><Link href="/">← Prabhav</Link><Link href="/editor#sample">Try the editor →</Link></nav>
    <header><b>VOICE LAB　 /　01　 TELUGU</b><h1>Can you hear the whisper?</h1>
    <p>One voice. Four sentences. Listen for the moment a whisper turns into speech.</p></header>
    <Lab />
  </main>;
}
