"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const links = [["#editor", "Editor"], ["#shorts", "Shorts"], ["#revoice", "Re-voice"], ["#voice", "Your voice"], ["#talk", "Dialogue"]];

/** The home page's header: hidden over the opening, then on screen for the rest of the page. On small screens the links move into a menu. */
export function Bar({ open }: { open: boolean }) {
  const menu = useRef<HTMLDivElement>(null);
  const [past, setPast] = useState(false);
  useEffect(() => {
    const stage = document.querySelector(".stage");
    if (!stage) return;
    const watch = new IntersectionObserver(([entry]) => setPast(!entry.isIntersecting), { rootMargin: "-90px 0px 0px" });
    watch.observe(stage);
    return () => watch.disconnect();
  }, []);
  const close = () => menu.current?.hidePopover();
  return (
    <header className="bar float glass" data-past={past || undefined}>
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
