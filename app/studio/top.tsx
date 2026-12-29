"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A tool's header. It leaves as you scroll down, and is back when you stop or turn round, so the way out is never far. */
export function Top({ stays, children }: { /** The editor's never moves. */ stays?: boolean; children: ReactNode }) {
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    if (stays) return;
    const el = bar.current!;
    let last = scrollY, rest = 0;
    const show = (on: boolean) => { el.toggleAttribute("data-shown", on); };
    // While someone types on a phone there's little room, so it keeps out of the way.
    const typing = () => innerWidth < 640 && document.activeElement?.matches("textarea, input:not([type=radio], [type=checkbox], [type=range], [type=file])");
    const using = () => Boolean(el.querySelector(":focus-visible, [aria-expanded=true]"));
    const move = () => {
      const now = Math.min(Math.max(0, scrollY), document.documentElement.scrollHeight - innerHeight), down = now > last + 2, up = now < last - 2;
      clearTimeout(rest);
      if (now < 4) { el.removeAttribute("data-float"); show(false); last = now; return; }
      if (now > el.offsetHeight) el.setAttribute("data-float", "");
      if (down) show(using()); else if (up) show(!typing());
      if (down || up) last = now;
      rest = window.setTimeout(() => show(!typing()), 170);
    };
    addEventListener("scroll", move, { passive: true });
    move();
    return () => { removeEventListener("scroll", move); clearTimeout(rest); };
  }, [stays]);
  return <header ref={bar} className="bar">{children}</header>;
}
