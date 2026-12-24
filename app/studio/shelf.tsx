"use client";

import { useState } from "react";
import { places } from "../../lib/places.ts";
import { languages } from "../../lib/types.ts";
import type { Saved } from "./library.ts";

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Scenes written before, kept in this browser. */
export function Shelf({ scenes, open, onOpen, onDelete }: { scenes: Saved[]; open?: string; onOpen: (s: Saved) => void; onDelete: (s: Saved) => void }) {
  const [sure, setSure] = useState("");
  return (
    <section className="shelf" aria-labelledby="shelf-title">
      <h2 id="shelf-title" tabIndex={-1}>Your scenes</h2>
      <p>Kept in this browser only. Clearing its data removes them.</p>
      <ul>
        {scenes.map((s) => {
          const best = s.takes[0];
          const { place, language } = s.input;
          return (
            <li key={s.id}>
              <button type="button" className="shelf-open" aria-current={s.id === open || undefined} onClick={() => onOpen(s)}>
                <span className="shelf-line" lang={languages[language].html}>{best?.text}</span>
                <span className="shelf-scene">{s.input.scene}</span>
                <span className="shelf-when">{place === "everyday" ? languages[language].name : `${languages[language].name} from ${places[place].name}`}, {day.format(s.at)}</span>
              </button>
              {sure === s.id
                ? <span className="controls"><button type="button" className="tool" autoFocus onClick={() => { setSure(""); onDelete(s); }}>Delete for good</button><button type="button" className="tool" onClick={() => setSure("")}>Keep it</button></span>
                : <button type="button" className="tool" onClick={() => setSure(s.id)}>Delete<span className="hidden"> this scene</span></button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
