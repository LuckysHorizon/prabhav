import Link from "next/link";
import type { ReactNode } from "react";
import { ready } from "../../lib/store.ts";
import { Icon } from "./icons.tsx";
import "./studio.css";

const places = [["studio", "Dialogue"], ["rehearse", "Rehearse"], ["shorts", "Shorts"], ["revoice", "Re-voice"], ["describe", "Describe"], ["access", "Access"], ["editor", "Editor"]] as const;

/** The page around each studio. The editor needs the room, so there the others are in a menu. */
export function Shell({ here, children }: { here: "studio" | "rehearse" | "shorts" | "revoice" | "describe" | "access" | "editor"; children: ReactNode }) {
  const links = places.map(([to, name]) => <Link key={to} href={`/${to}`} aria-current={here === to ? "page" : undefined}>{name}</Link>);
  return (
    <div className="studio">
      <a className="skip" href="#main">Skip to content</a>
      <div className="glow" aria-hidden="true" />
      <header className="bar">
        <Link className="name" href="/" aria-label="Prabhav, home">Prabhav</Link>
        {here === "editor" ? (
          <>
            <button type="button" className="ed-menu" popoverTarget="studios">Editor<Icon name="open" /></button>
            <nav id="studios" className="ed-studios" popover="auto" aria-label="Studios">{links}</nav>
          </>
        ) : <nav aria-label="Studios">{links}</nav>}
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
