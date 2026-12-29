"use client";

import { useState, type CSSProperties } from "react";
import "./making.css";

/** A glass sun that breathes while something is being made. */
const Orb = ({ word }: { word: string }) => (
  <div className="orb" aria-hidden="true"><i /><span>{[...word].map((c, i) => <b key={i} style={{ "--i": i } as CSSProperties}>{c}</b>)}</span></div>
);

/**
 * What's happening while you wait. The steps roll up as each one is done, as in Aceternity's Multi Step Loader,
 * but they follow the real work, never a timer. `next` is only for steps that are sure to come.
 */
export function Making({ now, next = [], word = "Making", live, beside }: { now: string; next?: string[]; word?: string; live?: boolean; beside?: boolean }) {
  const [seen, setSeen] = useState([now]);
  if (seen.at(-1) !== now) setSeen([...seen, now]);
  const all = [...seen, ...next], at = seen.length - 1;
  return (
    <div className="making" data-beside={beside || undefined}>
      <Orb word={word} />
      {live && <p className="hidden" role="status">{now}</p>}
      <div className="making-steps" aria-hidden="true">
        <ol style={{ "--at": at } as CSSProperties}>
          {all.map((s, i) => <li key={`${i}${s}`} data-state={i < at ? "done" : i === at ? "now" : undefined} style={{ opacity: Math.max(0, 1 - Math.abs(i - at) * 0.34) }}><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" /><path pathLength="1" d="m7.800 12.300 2.900 2.900 5.500-6" /></svg><span>{s}</span></li>)}
        </ol>
      </div>
    </div>
  );
}
