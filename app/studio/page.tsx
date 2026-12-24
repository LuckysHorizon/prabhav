import type { Metadata } from "next";
import Link from "next/link";
import { Studio } from "./studio";
import "./studio.css";

export const metadata: Metadata = {
  title: "Studio | Prabhav",
  description: "Describe a scene and hear three original lines, performed.",
};

export default function Page() {
  const open = Boolean(process.env.SARVAM_API_KEY && process.env.SESSION_SECRET);
  return (
    <div className="studio">
      <a className="skip" href="#main">Skip to content</a>
      <div className="glow" aria-hidden="true" />
      <header className="bar">
        <Link className="name" href="/" aria-label="Prabhav, home">Prabhav</Link>
        <nav aria-label="Page"><Link href="/#talk">How it works</Link></nav>
      </header>
      <main id="main" tabIndex={-1}>
        {open ? <Studio /> : (
          <div className="opening">
            <h1>The studio opens soon</h1>
            <p>It&rsquo;s working on our side and being tested. Until then, see <Link href="/#talk">how it works</Link>.</p>
          </div>
        )}
      </main>
    </div>
  );
}
