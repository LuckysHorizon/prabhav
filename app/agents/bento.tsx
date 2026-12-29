"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import prints from "../../lib/voice-prints.json";
import { voices } from "../../lib/voices.ts";
import { Mark } from "../marks.tsx";
import { Icon } from "../studio/icons.tsx";
import "./bento.css";

const telugu = [...voices["te-IN"].woman.slice(0, 2), voices["te-IN"].man[0]], shapes = prints["te-IN"] as unknown as Record<string, [string, number]>;
const step = (i: number) => ({ "--i": i }) as CSSProperties;

// Each card shows the answer its request gets, drawn small. The words beside it say the same, so screen readers skip the drawing.
const drawn: ReactNode[] = [
  <div key="captions" className="b-captions"><p style={step(0)}>The tea is ready, come and sit with me before it gets cold<em>Too fast</em></p><p style={step(1)}>The tea is ready,<br />come and sit with me<Icon name="done" /></p><p style={step(2)}>before it gets cold<Icon name="done" /></p></div>,
  <ul key="voices" className="b-voices">{telugu.map((v, i) => <li key={v.id} style={step(i)}><span><Icon name="play" solid /></span><strong>{v.name}</strong><svg viewBox="0 0 90 24" preserveAspectRatio="none">{[...(shapes[v.id]?.[0] ?? "")].map((d, n) => { const h = 3 + Number(d) * 2.2; return <rect key={n} x={n * 3} y={12 - h / 2} width="1.7" height={h} rx="0.8" />; })}</svg></li>)}</ul>,
  <div key="direct" className="b-direct"><p>{"You came back. I had stopped waiting.".split(" ").map((w, i, all) => <span key={i} style={{ ...step(i), "--cold": i / (all.length - 1) } as CSSProperties}>{w} </span>)}</p><div><b>Starts warm</b><i /><b>Ends cold</b></div></div>,
  <div key="open" className="b-open"><p style={step(0)}>This opens the right tool. Your request is already filled in.</p><p style={step(1)}><Mark tool="access" /><span><strong>Access</strong>Find who your video leaves out, and fix it</span></p></div>,
];

/** Four things to ask, after Aceternity's bento with skeletons. Each plays once, when you reach it. */
export function Bento({ list }: { list: { ask: string; uses: string }[] }) {
  const box = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cards = [...box.current!.children].filter((c) => c.getBoundingClientRect().top > innerHeight * 0.85);
    cards.forEach((c) => c.setAttribute("data-play", "wait"));
    const seen = new IntersectionObserver((all) => all.forEach((e) => { if (e.isIntersecting) { e.target.setAttribute("data-play", "now"); seen.unobserve(e.target); } }), { threshold: 0.35 });
    cards.forEach((c) => seen.observe(c));
    return () => { seen.disconnect(); cards.forEach((c) => c.removeAttribute("data-play")); };
  }, []);
  return <ul className="bento" ref={box}>{list.map((a, i) => <li key={a.ask}><div className="bento-art" aria-hidden="true">{drawn[i]}</div><q>{a.ask}</q><p>{a.uses}</p></li>)}</ul>;
}
