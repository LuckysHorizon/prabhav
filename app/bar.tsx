"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { places } from "./places.ts";
import { HelpButton, ToolsButton, Ways } from "./ways.tsx";

/** The home page's header: hidden over the opening and while you scroll down, back as soon as you stop or scroll up. On small screens the tools move into a menu. Make my video is the button, so it isn't a link as well. */
export function Bar({ open }: { open: boolean }) {
  const bar = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let last = window.scrollY, rest = 0;
    const move = () => {
      const now = Math.max(0, window.scrollY);
      // The opening carries the name itself, so nothing is missing until that has gone.
      const name = document.querySelector(".stage .brand");
      const past = !name || name.getBoundingClientRect().bottom < 0;
      clearTimeout(rest);
      if (past) rest = window.setTimeout(() => setShown(true), 170);
      // Small wobbles of a finger or a trackpad don't count as a change of direction.
      if (past && Math.abs(now - last) < 8) return;
      const using = document.querySelector("#tools:popover-open") || bar.current?.querySelector(":focus-visible");
      setShown(past && (now < last || !!using));
      last = now;
    };
    window.addEventListener("scroll", move, { passive: true });
    return () => { window.removeEventListener("scroll", move); clearTimeout(rest); };
  }, []);
  return (
    <>
      <header ref={bar} className="bar float glass" data-shown={shown || undefined}>
        <a className="name" href="#main" aria-label="Prabhav, top of page">Prabhav</a>
        {open && <nav className="links" aria-label="Tools">{places.filter((p) => p.id !== "make").map((p) => <Link key={p.id} href={`/${p.id}`}>{p.name}</Link>)}<Link href="/agents">Agents</Link></nav>}
        <div className="ways-end">{open && <ToolsButton here="home" />}<HelpButton />{open && <Link className="button enter" href="/make">Make my video</Link>}</div>
      </header>
      <Ways here="home" />
    </>
  );
}
