"use client";
import { useState } from "react";
import { captionOnly, languages } from "../lib/types.ts";
import "./alphabets.css";

const all = [...Object.values(languages).map((l) => ({ name: l.name, own: l.own, html: l.html, spoken: true })), ...Object.values(captionOnly).map((l) => ({ name: l.name, own: l.own, html: l.html, spoken: false }))];
const half = Math.ceil(all.length / 2), rows = [all.slice(0, half), all.slice(half)];

/** Every language, in its own letters. The movement is adapted from Marquee by Magic UI (MIT), found on 21st.dev. It can be paused, and it's a plain list for people who asked for less motion. */
export function Alphabets() {
  const [still, setStill] = useState(false);
  return (
    <section className="alphabets" aria-labelledby="alphabets-title" data-still={still || undefined}>
      <div>
        <div className="intro"><h2 id="alphabets-title">{all.length} languages, in their own letters</h2><p>Prabhav writes captions in all of them, and speaks {all.filter((l) => l.spoken).length}.</p></div>
        <button type="button" className="alphabets-still" aria-pressed={still} onClick={() => setStill(!still)}>Pause the languages</button>
      </div>
      {rows.map((row, i) => (
        <div className="alphabets-row" key={i}>
          {[0, 1].map((copy) => <ul key={copy} aria-hidden={copy > 0 || undefined}>{row.map((l) => <li key={l.html}><span lang={l.html} data-own={l.own}>{l.own}</span> <small>{l.name}</small></li>)}</ul>)}
        </div>
      ))}
    </section>
  );
}
