import Link from "next/link";
import type { ReactNode } from "react";
import { ready } from "../../lib/store.ts";
import { places, type Here } from "../places.ts";
import { HelpButton, ToolsButton, Ways } from "../ways.tsx";
import { Top } from "./top.tsx";
import { Dock } from "../show/dock.tsx";
import "./studio.css";
import "./look.css";
import "./glass.css";
import "./finish.css";

/** The page around each tool. With room, every tool is a link. On small screens and in the editor, they are in one menu. Help is always last. */
export function Shell({ here, children }: { here: Exclude<Here, "home">; children: ReactNode }) {
  return (
    <div className="studio" data-here={here}>
      <a className="skip" href="#main">Skip to content</a>
      <div className="glow" aria-hidden="true" />
      <Top stays={here === "editor"}>
        <Link className="name" href="/" aria-label="Prabhav, home">Prabhav</Link>
        {here !== "editor" && <nav aria-label="Tools">{places.map((p) => <Link key={p.id} href={`/${p.id}`} aria-current={here === p.id ? "page" : undefined}>{p.name}</Link>)}<Link href="/agents" aria-current={here === "agents" ? "page" : undefined}>Agents</Link></nav>}
        <div className="ways-end"><ToolsButton here={here} /><HelpButton /></div>
      </Top>
      {here !== "editor" && <Dock here={here} />}
      <Ways here={here} />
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
