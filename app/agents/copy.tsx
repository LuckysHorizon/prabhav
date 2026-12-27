"use client";

import { useEffect, useRef, useState } from "react";
import { agents, Logo, skillLogo, slug } from "../logos.tsx";
import { Icon } from "../studio/icons.tsx";
import "./copy.css";

/** Something to copy, with its button. */
export function Copy({ text, what }: { text: string; what: string }) {
  const [state, setState] = useState<"" | "done" | "failed">(""), later = useRef(0), code = useRef<HTMLElement>(null);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState("done"); }
    catch { getSelection()?.selectAllChildren(code.current!); setState("failed"); }
    clearTimeout(later.current);
    later.current = window.setTimeout(() => setState(""), 2400);
  };
  return (
    <div className="copy">
      <pre tabIndex={0} aria-label={what}><code ref={code}>{text}</code></pre>
      <button type="button" className="tool" onClick={copy} aria-label={`Copy ${what}`}><Icon name={state === "done" ? "done" : "copy"} />{state === "done" ? "Copied" : "Copy"}</button>
      <span className="visually-hidden" role="status">{state === "done" ? "Copied" : state ? "Selected. Copy it with your keyboard." : ""}</span>
    </div>
  );
}

export type Client = { name: string; steps?: string[]; note?: string; code?: string; what?: string };
/** How to connect, for each agent. */
export function Clients({ list }: { list: Client[] }) {
  const [at, setAt] = useState(0), c = list[at], box = useRef<HTMLDivElement>(null);
  // A link such as /agents#cursor opens on that agent.
  useEffect(() => {
    const go = () => { const i = list.findIndex((x) => slug(x.name) === location.hash.slice(1)); if (i >= 0) { setAt(i); box.current?.scrollIntoView({ block: "center" }); } };
    go();
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, [list]);
  return (
    <div className="clients" ref={box}>
      <fieldset><legend className="visually-hidden">Which agent do you use?</legend>
        {list.map((x, i) => <label key={x.name}><input type="radio" name="client" checked={at === i} onChange={() => setAt(i)} /><span><Logo src={agents.find((a) => a.name === x.name)!.logo} size={32} />{x.name}</span></label>)}
      </fieldset>
      <div className="client" aria-live="polite">
        {c.steps && <ol>{c.steps.map((s) => <li key={s}>{s}</li>)}</ol>}
        {c.note && <p>{c.note}</p>}
        {c.code && <Copy key={c.name} text={c.code} what={c.what ?? "the command"} />}
      </div>
    </div>
  );
}

export type Card = { name: string; what: string; group: string; words: string };
/** Every skill, with a search box. */
export function Library({ list, groups }: { list: Card[]; groups: readonly string[] }) {
  const [words, setWords] = useState("");
  const all = words.toLowerCase().split(/\s+/).filter(Boolean), found = list.filter((s) => all.every((w) => s.words.includes(w)));
  return (
    <div className="library">
      <label className="find"><Icon name="search" /><span className="visually-hidden">Search the skills</span><input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Search, for example captions or Telugu" /></label>
      <p className="visually-hidden" role="status">{words ? `${found.length} found` : ""}</p>
      {groups.map((g) => { const inside = found.filter((s) => s.group === g); return inside.length > 0 && (
        <section key={g} aria-label={g}><h3>{g}</h3>
          <ul>{inside.map((s) => <li key={s.name}><a href={`/skills/${s.name}`}><Logo src={skillLogo(s.name)} size={32} /><strong>{s.name}</strong><span>{s.what}</span></a></li>)}</ul>
        </section>); })}
      {!found.length && <p className="none">No skill has those words. Try a shorter one, such as voice.</p>}
    </div>
  );
}
