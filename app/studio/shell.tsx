import Link from "next/link";
import type { ReactNode } from "react";
import { ready } from "../../lib/store.ts";
import "./studio.css";

/** The page around both studios. */
export function Shell({ here, children }: { here: "studio" | "shorts" | "revoice" | "describe" | "access" | "editor"; children: ReactNode }) {
  return (
    <div className="studio">
      <a className="skip" href="#main">Skip to content</a>
      <div className="glow" aria-hidden="true" />
      <header className="bar">
        <Link className="name" href="/" aria-label="Prabhav, home">Prabhav</Link>
        <nav aria-label="Studios">
          <Link href="/studio" aria-current={here === "studio" ? "page" : undefined}>Dialogue</Link>
          <Link href="/shorts" aria-current={here === "shorts" ? "page" : undefined}>Shorts</Link>
          <Link href="/revoice" aria-current={here === "revoice" ? "page" : undefined}>Re-voice</Link>
          <Link href="/describe" aria-current={here === "describe" ? "page" : undefined}>Describe</Link>
          <Link href="/access" aria-current={here === "access" ? "page" : undefined}>Access</Link>
          <Link href="/editor" aria-current={here === "editor" ? "page" : undefined}>Editor</Link>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        {ready() ? children : (
          <div className="opening">
            <h1>The studio opens soon</h1>
            <p>It&rsquo;s working on our side and being tested. Until then, see <Link href="/#talk">how it works</Link>.</p>
          </div>
        )}
      </main>
    </div>
  );
}
