"use client";

import Link from "next/link";
import { useRef } from "react";

const links = [["#editor", "Editor"], ["#shorts", "Shorts"], ["#revoice", "Re-voice"], ["#voice", "Your voice"], ["#talk", "Dialogue"]];

/** The home page's glass header. On small screens the links move into a menu. */
export function Bar({ open }: { open: boolean }) {
  const menu = useRef<HTMLDivElement>(null);
  const close = () => menu.current?.hidePopover();
  return (
    <header className="bar float glass">
      <a className="name" href="#main" aria-label="Prabhav, top of page">Prabhav</a>
      <nav className="links" aria-label="Page">{links.map(([to, name]) => <a key={to} href={to}>{name}</a>)}</nav>
      {open && <Link className="button enter" href="/editor">Open the editor</Link>}
      <button type="button" className="menu" popoverTarget="menu" aria-label="Menu">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" /></svg>
      </button>
      <div id="menu" className="page-menu glass" popover="auto" ref={menu}>
        <nav aria-label="Menu">{links.map(([to, name]) => <a key={to} href={to} onClick={close}>{name}</a>)}</nav>
        {open && <Link className="button" href="/editor">Open the editor</Link>}
      </div>
    </header>
  );
}
