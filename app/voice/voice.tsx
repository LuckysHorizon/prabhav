"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Sun } from "./orb.tsx";
import "./voice.css";

const Agent = dynamic(() => import("./agent.tsx").then((m) => m.Agent), { ssr: false });
/** Pages that are a film, are Saathi already, or are only our feedback on the voice. */
const without = ["/saathi", "/film", "/demo", "/judges", "/listen"];

/** The button on every page that starts the voice agent. The agent itself is only fetched once it's wanted, and it stays through every page. */
export function Voice() {
  const path = usePathname(), [on, setOn] = useState(false), [early, setEarly] = useState(true), hidden = without.some((p) => path.startsWith(p));
  useEffect(() => {
    const start = () => setOn(true);
    addEventListener("prabhav-talk", start);
    return () => removeEventListener("prabhav-talk", start);
  }, []);
  // Saathi's own page has a microphone of its own.
  useEffect(() => { if (hidden) setOn(false); }, [hidden]);
  // The home page opens with its own picture and buttons. On a phone the agent waits until those have scrolled by.
  useEffect(() => {
    const stage = path === "/" ? document.querySelector(".stage") : null;
    if (!stage) { setEarly(false); return; }
    const watch = new IntersectionObserver(([entry]) => setEarly(entry.isIntersecting), { rootMargin: "-90px 0px 0px" });
    watch.observe(stage);
    return () => watch.disconnect();
  }, [path]);
  if (hidden) return null;
  return on ? <Agent path={path} onClose={() => setOn(false)} />
    : <button type="button" className="va-start" data-voice data-dark={path === "/editor" || undefined} data-early={path === "/" && early || undefined} onClick={() => setOn(true)}><Sun size={path === "/editor" ? 24 : 38} /><span>Talk to Saathi</span></button>;
}
