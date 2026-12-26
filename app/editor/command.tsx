"use client";
import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { Icon, type IconName } from "../studio/icons.tsx";
import { Badge, type Role } from "./crew.tsx";
import "./command.css";

export type Command = { group: string; name: string; /** Other words people might type. */ also?: string; keys?: string; off?: boolean; run: () => void } & ({ icon: IconName; who?: undefined } | { who: Role; icon?: undefined });
export type CommandHandle = { open: () => void; isOpen: () => boolean };

/** Everything the editor can do, found by typing. What isn't an action can be asked of the agent. The idea is the Command menu by shadcn, found on 21st.dev, built here on a plain dialog. */
export function CommandMenu({ ref, commands, onAsk }: { ref: Ref<CommandHandle>; commands: Command[]; onAsk?: (wish: string) => void }) {
  const box = useRef<HTMLDialogElement>(null), list = useRef<HTMLUListElement>(null), [text, setText] = useState(""), [at, setAt] = useState(0);
  useImperativeHandle(ref, () => ({ isOpen: () => Boolean(box.current?.open), open: () => { setText(""); setAt(0); box.current?.showModal(); } }), []);
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = commands.filter((c) => !c.off && words.every((w) => `${c.name} ${c.group} ${c.also ?? ""}`.toLowerCase().includes(w)));
  if (text.trim() && onAsk) found.push({ group: "Ask the crew", name: `“${text.trim()}”`, icon: "agent", run: () => onAsk(text.trim()) });
  const now = Math.min(at, found.length - 1);
  const go = (n: number) => { setAt(n); list.current?.querySelector(`#command-${n}`)?.scrollIntoView({ block: "nearest" }); };
  // Closed first, so what the action opens or focuses isn't undone by the dialog closing.
  const pick = (c?: Command) => { if (!c) return; box.current?.close(); c.run(); };
  return (
    <dialog ref={box} className="ed-command" aria-label="Search actions" onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="ed-command-ask"><Icon name="search" />
        <input type="text" role="combobox" autoFocus autoComplete="off" spellCheck={false} maxLength={1000} aria-label="What do you want to do?" aria-expanded="true" aria-controls="command-list" aria-activedescendant={now >= 0 ? `command-${now}` : undefined} placeholder="What do you want to do?" value={text}
          onChange={(event) => { setText(event.target.value); setAt(0); list.current?.scrollTo(0, 0); }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); if (found.length) go((now + (event.key === "ArrowDown" ? 1 : -1) + found.length) % found.length); }
            else if (event.key === "Enter") { event.preventDefault(); pick(found[now]); }
          }} />
        <kbd>Esc</kbd>
      </div>
      <ul ref={list} id="command-list" role="listbox" aria-label="Actions">
        {found.map((c, i) => (
          <li key={`${c.group}${c.name}`} role="presentation">
            {c.group !== found[i - 1]?.group && <p aria-hidden="true">{c.group}</p>}
            <div id={`command-${i}`} role="option" aria-selected={i === now} aria-label={`${c.name}, ${c.group}`} onPointerMove={() => { if (i !== now) setAt(i); }} onClick={() => pick(c)}>
              {c.who ? <Badge who={c.who} /> : <span className="ed-command-icon"><Icon name={c.icon} /></span>}<span>{c.name}</span>{c.keys && <kbd aria-hidden="true">{c.keys}</kbd>}
            </div>
          </li>
        ))}
      </ul>
      {!found.length && <p className="aside" role="status">Nothing matches. Try a shorter word.</p>}
    </dialog>
  );
}
