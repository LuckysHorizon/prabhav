"use client";

import { Fragment, useEffect, useRef } from "react";
import { agents, Logo, slug } from "../logos.tsx";
import "./lead.css";

const named = agents.filter((a) => a.name !== "Another agent");
const sides = { top: "inset(0 0 100% 0)", right: "inset(0 0 0 100%)", bottom: "inset(100% 0 0 0)", left: "inset(0 100% 0 0)" };
/** The side of a word that the pointer crossed. */
function side(e: { clientX: number; clientY: number }, el: Element): keyof typeof sides {
  const b = el.getBoundingClientRect(), gaps = [["top", e.clientY - b.top], ["right", b.right - e.clientX], ["bottom", b.bottom - e.clientY], ["left", e.clientX - b.left]] as const;
  return [...gaps].sort((a, c) => Math.abs(a[1]) - Math.abs(c[1]))[0][0];
}

/**
 * Each agent's name is selected like a layer in a design tool: a frame slides between them, and the logo fills from the side you came in on.
 * The idea is Aceternity's Direction Aware Selection. Choosing one opens its steps below.
 */
export function Names() {
  const box = useRef<HTMLParagraphElement>(null), frame = useRef<HTMLSpanElement>(null), on = useRef<HTMLElement | null>(null);
  function select(el: HTMLElement, from: keyof typeof sides) {
    const f = frame.current!, x = el.offsetLeft - 7, y = el.offsetTop - 4, w = el.offsetWidth + 14, h = el.offsetHeight + 8;
    f.style.cssText = `transform:translate(${x}px,${y}px);width:${w}px;height:${h}px`;
    f.lastElementChild!.textContent = `${Math.round(w)} × ${Math.round(h)}`;
    if (on.current === el) return;
    const fill = (a: HTMLElement) => a.querySelector<HTMLElement>(".name-fill")!;
    if (on.current) fill(on.current).style.clipPath = sides[from === "left" ? "right" : from === "right" ? "left" : from];
    const mine = fill(el);
    mine.style.transition = "none"; mine.style.clipPath = sides[from]; void mine.offsetWidth; mine.style.transition = ""; mine.style.clipPath = "inset(0)";
    on.current = el;
    f.dataset.on = "";
  }
  useEffect(() => {
    const first = box.current!.querySelector("a")!, again = () => select(on.current ?? first, "left"), watch = new ResizeObserver(again);
    watch.observe(box.current!);
    document.fonts?.ready.then(again);
    // It glides only once it has a place to start from.
    const ready = setTimeout(() => frame.current?.setAttribute("data-moves", ""), 80);
    return () => { watch.disconnect(); clearTimeout(ready); };
  }, []);
  return (
    <p className="names" ref={box}>
      Connect it once to{" "}
      {named.map((a, i) => <Fragment key={a.name}>{i === named.length - 1 && "or "}<span className="agent-name"><a href={`#${slug(a.name)}`} onPointerEnter={(e) => select(e.currentTarget, side(e, e.currentTarget))} onFocus={(e) => select(e.currentTarget, "left")}><span className="name-logo" aria-hidden="true"><Logo src={a.logo} size={26} /><span className="name-fill"><Logo src={a.logo} size={26} /></span></span>{a.name}</a>{i < named.length - 1 ? "," : "."}</span>{" "}</Fragment>)}
      There’s no key and no account.
      <span className="names-frame" ref={frame} aria-hidden="true"><i /><i /><i /><i /><small /></span>
    </p>
  );
}
