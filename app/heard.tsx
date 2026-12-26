"use client";
import { useState } from "react";

type Row = { from: number; to: number; words: { text: string; wrong: boolean }[] };
type Language = { code: string; name: string; own: string; html: string; right: number; words: number; seconds: number; rows: Row[] };

/** The captions our test really made, one language at a time, with every mistake marked. */
export function Heard({ list, right, words }: { list: Language[]; right: string; words: number }) {
  const [code, setCode] = useState("te-IN"), now = list.find((l) => l.code === code)!, off = now.words - now.right;
  return (
    <div className="heard">
      <fieldset>
        <legend>{right}% of {words} words right</legend>
        {list.map((l) => (
          <label key={l.code}>
            <input type="radio" name="heard" checked={l.code === code} onChange={() => setCode(l.code)} />
            <span lang={l.html}>{l.own}</span>{l.name !== l.own && <span className="hidden">, {l.name}</span>}
            <i aria-hidden="true"><b style={{ transform: `scaleX(${l.right / l.words})` }} /></i>
            <small>{l.right} of {l.words}</small>
          </label>
        ))}
      </fieldset>
      <div className="heard-rows" aria-live="polite">
        <p>{now.name}, {off === 0 ? "with nothing wrong" : off === 1 ? "with one difference from the script" : `with ${off} differences from the script`}</p>
        <ol lang={now.html} key={now.code}>
          {now.rows.map((r) => (
            <li key={r.from} style={{ ["--long" as string]: r.to - r.from }}>
              <time>{r.from.toFixed(1)}s</time>
              <span>{r.words.map((w, i) => <span key={i}>{i > 0 && " "}{w.wrong ? <mark>{w.text}</mark> : w.text}</span>)}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
