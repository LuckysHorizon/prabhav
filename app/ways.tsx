"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { find, groups, guides, places, quick, type Here } from "./places.ts";
import { Mark } from "./marks.tsx";
import { Icon } from "./studio/icons.tsx";
import { showAround, Tour } from "./tour.tsx";
import "./ways.css";

/** Opens the list of tools. It says which one you're in. */
export const ToolsButton = ({ here }: { here: Here }) => (
  <button type="button" className="ways-open" data-long={(places.find((p) => p.id === here)?.name.length ?? 0) > 10 || undefined} popoverTarget="tools">{places.find((p) => p.id === here)?.name ?? "Tools"}<Icon name="open" /></button>
);
/** Always the last thing beside the tools, on every page. */
export const HelpButton = () => (
  <button type="button" className="ways-help" aria-haspopup="dialog" onClick={() => dispatchEvent(new Event("prabhav-help"))}><Icon name="help" /><span>Help</span></button>
);

/** The list of tools and the help sheet. Goes outside the header, so hiding the header can't hide them. */
export function Ways({ here }: { here: Here }) {
  const menu = useRef<HTMLElement>(null), box = useRef<HTMLDialogElement>(null);
  const [words, setWords] = useState(""), [sample, setSample] = useState(false);
  const guide = guides[here], found = find(words);
  const trial = () => [...document.querySelectorAll<HTMLButtonElement>("[data-sample]")].find((b) => !b.disabled && b.checkVisibility());
  useEffect(() => {
    const open = () => { setSample(Boolean(trial())); setWords(""); if (!box.current?.open) box.current?.showModal(); box.current?.scrollTo(0, 0); };
    addEventListener("prabhav-help", open);
    return () => removeEventListener("prabhav-help", open);
  }, []);
  const close = () => box.current?.close();
  return (
    <>
      <nav id="tools" className="ways-menu" data-here={here} popover="auto" aria-label="Tools" ref={menu}>
        <Link className="ways-first" href="/make#sample" onClick={() => menu.current?.hidePopover()}><Mark tool="make" /><span><strong>New here? Start with this</strong> <span>Watch our sample turn into a finished video</span></span></Link>
        {groups.map((g) => (
          <section key={g.name} aria-label={g.name}>
            <p aria-hidden="true">{g.name}</p>
            <ul>{g.places.map((p) => <li key={p.id}><Link href={`/${p.id}`} aria-current={p.id === here ? "page" : undefined} onClick={() => menu.current?.hidePopover()}><Mark tool={p.id} /><span><strong>{p.name}</strong> <span>{p.what}</span></span></Link></li>)}</ul>
          </section>
        ))}
        <section aria-label="For your own agent" className="ways-agents">
          <ul>{[["/agents", "agents", "Connect your agent", "Let it use Prabhav for you"], ["/skills", "skills", "Skills library", "Guides your agent can learn from"]].map(([to, mark, name, what]) => <li key={to}><Link href={to} onClick={() => menu.current?.hidePopover()}><Mark tool={mark} /><span><strong>{name}</strong> <span>{what}</span></span></Link></li>)}</ul>
        </section>
      </nav>
      <dialog ref={box} className="ways-sheet" aria-labelledby="help-title" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        <div className="ways-in">
          <header><h2 id="help-title">{guide.title}</h2><button type="button" className="ways-close" aria-label="Close help" onClick={close}><Icon name="close" /></button></header>
          <ol className="ways-steps">{guide.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          <div className="ways-go">
            {here === "home" ? <Link className="button" href="/make#sample">Try our sample video</Link> : here !== "agents" && <button type="button" className="button" onClick={() => { close(); showAround(); }}>Show me around</button>}
            {here !== "home" && sample && <button type="button" className="button light" onClick={() => { const b = trial(); close(); b?.scrollIntoView({ block: "center" }); b?.click(); }}>Try our sample</button>}
          </div>
          <h3>Good to know</h3>
          <ul className="ways-know">{guide.know.map((s) => <li key={s}>{s}</li>)}</ul>
          <h3 id="quick-title">Quick answers</h3>
          <div className="ways-find"><Icon name="search" /><input type="search" value={words} maxLength={80} placeholder="Captions, undo, save" aria-labelledby="quick-title" onChange={(e) => setWords(e.target.value)} /></div>
          <div className="ways-answers">
            {found.map((q) => (
              <details key={q.ask} name="quick"><summary>{q.ask}<Icon name="open" /></summary><p>{q.answer} {q.to && q.to[0] !== `/${here}` && <Link href={q.to[0]} onClick={close}>{q.to[1]}</Link>}</p></details>
            ))}
          </div>
          <p className="ways-none" role="status">{words.trim() ? found.length ? `${found.length} of ${quick.length} answers` : "No answer has those words. Try one word, such as captions." : ""}</p>
          <footer>
            {here !== "saathi" && <Link href="/saathi" onClick={close}><Icon name="mic" />Rather talk? Use Saathi</Link>}
            <a href="https://github.com/LuckysHorizon/prabhav/blob/main/docs/GUIDE.md" target="_blank" rel="noreferrer">Read the full guide<span className="ways-new"> (opens a new tab)</span></a>
          </footer>
        </div>
      </dialog>
      {here !== "home" && here !== "saathi" && here !== "agents" && <Tour here={here} />}
    </>
  );
}

/** Something said once, where it's needed. After "Got it" it never comes back in this browser. */
export function useTip(id: string): [boolean, () => void] {
  const [seen, setSeen] = useState(true), key = `prabhav-tip-${id}`;
  useEffect(() => { try { setSeen(localStorage.getItem(key) === "seen"); } catch { /* Without storage it could never be put away, so it isn't shown. */ } }, [key]);
  return [!seen, () => { setSeen(true); try { localStorage.setItem(key, "seen"); } catch { /* It's gone for this visit. */ } }];
}
export const Tip = ({ children, onDone }: { children: string; onDone: () => void }) => (
  <div className="tip" role="status"><p>{children}</p><button type="button" onClick={onDone}>Got it</button></div>
);
