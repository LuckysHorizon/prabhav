"use client";
import { useState } from "react";
import "./compare.css";

/** The same shot before and after. Adapted from Image Comparison by Motion Primitives (MIT), found on 21st.dev, with a real slider so keys and screen readers can move it. */
export function Compare({ before, after, alt, name }: { before: string; after: string; alt: string; name: string }) {
  const [at, setAt] = useState(38);
  return (
    <div className="compare" style={{ "--at": `${at}%` } as React.CSSProperties}>
      <img src={after} width={720} height={1280} loading="lazy" alt={alt} />
      <img src={before} width={720} height={1280} loading="lazy" alt="" />
      <input type="range" min={0} max={100} value={at} aria-label={`${name}, before and after`} aria-valuetext={`${100 - at}% of the finished picture showing`} onChange={(event) => setAt(Number(event.target.value))} />
      <i aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5" /></svg></i>
    </div>
  );
}
