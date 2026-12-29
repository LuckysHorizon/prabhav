"use client";

import Link from "next/link";
import { useRef, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { Mark } from "../marks.tsx";
import { places, type Here } from "../places.ts";
import "./dock.css";

const near = ["make", "editor", "shorts", "revoice", "message"], reach = 2.1, grow = 0.5;

/**
 * On a phone, the tools people use most stay under the thumb, each with its own logo.
 * Slide along it and the logos swell under your finger, as in the Mac's dock and Aceternity's Floating Dock. Let go to open the one you're on.
 */
export function Dock({ here }: { here: Here }) {
  const box = useRef<HTMLElement>(null), from = useRef<number | null>(null), slid = useRef(false), hot = useRef(-1);
  // The tool you're in is always there, so you can see where you are.
  const ids = near.includes(here) ? near : [...near.slice(0, -1), here];
  const name = (id: string) => places.find((p) => p.id === id)?.name ?? "Connect your agent";

  function swell(x: number | null) {
    const el = box.current!, items = [...el.children] as HTMLElement[], size = items[0].offsetWidth, gap = items[1].offsetLeft - items[0].offsetLeft - size, left = el.getBoundingClientRect().left;
    const far = items.map((i) => x === null ? 9 : Math.abs(x - left - i.offsetLeft - size / 2) / (size + gap)), raw = far.map((d) => 1 + (d < reach ? grow * Math.cos((d / reach) * Math.PI / 2) ** 2 : 0));
    // What swells takes its room from the others, so the dock never grows past the screen.
    const share = items.length / raw.reduce((a, b) => a + b, 0), scales = raw.map((s) => s * (1 + (share - 1) * 0.8));
    const total = scales.reduce((a, s) => a + s * size, 0) - items.length * size;
    let before = -total / 2;
    hot.current = x === null ? -1 : far.indexOf(Math.min(...far));
    items.forEach((el, i) => { const more = (scales[i] - 1) * size; el.style.setProperty("--s", scales[i].toFixed(3)); el.style.setProperty("--x", `${(before + more / 2).toFixed(1)}px`); before += more; el.toggleAttribute("data-hot", i === hot.current); });
    el.toggleAttribute("data-live", x !== null);
  }
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && from.current === null) return;
    if (from.current !== null && Math.abs(e.clientX - from.current) > 10) slid.current = true;
    if (e.pointerType === "mouse" || slid.current) swell(e.clientX);
  };
  const lift = (e: PointerEvent) => {
    const at = hot.current, b = box.current!.getBoundingClientRect(), inside = e.clientY > b.top - 40 && e.clientY < b.bottom + 40;
    from.current = null;
    if (e.pointerType === "mouse") return;
    swell(null);
    if (slid.current && inside && at >= 0) (box.current!.children[at] as HTMLElement).click();
  };
  // After a slide, the browser's own click would open the logo where the finger started.
  const click = (e: MouseEvent) => { if (slid.current && e.nativeEvent.isTrusted) { e.preventDefault(); e.stopPropagation(); } };

  return (
    <nav ref={box} className="dock" aria-label="Main tools" style={{ "--n": ids.length + 1 } as CSSProperties}
      onPointerDown={(e) => { from.current = e.clientX; slid.current = false; }} onPointerMove={move} onPointerUp={lift} onPointerCancel={() => { from.current = null; swell(null); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") swell(null); }} onClickCapture={click} onContextMenu={(e) => e.preventDefault()}>
      {ids.map((id) => <Link key={id} href={`/${id}`} draggable={false} aria-label={name(id)} aria-current={id === here ? "page" : undefined}><b><Mark tool={id} /></b><span aria-hidden="true">{name(id)}</span></Link>)}
      <button type="button" popoverTarget="tools" aria-label="All tools"><b><svg viewBox="0 0 48 48" width="32" height="32" aria-hidden="true"><rect width="48" height="48" fill="#fff" /><g fill="#1e2033"><rect x="11" y="11" width="11" height="11" rx="3.6" /><rect x="26" y="11" width="11" height="11" rx="3.6" /><rect x="11" y="26" width="11" height="11" rx="3.6" /></g><rect x="26" y="26" width="11" height="11" rx="3.6" fill="#ff7a1a" /></svg></b><span aria-hidden="true">All tools</span></button>
    </nav>
  );
}
