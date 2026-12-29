"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { captionOnly, captionOnlyCodes, languageCodes, languages, type CaptionOnly, type Language } from "../lib/types.ts";
import { Icon } from "./studio/icons.tsx";
import "./pick.css";

export type Choice<T extends string> = { value: T; name: string; /** Said quietly at the end of the row. */ note?: string; /** The name's own language, for its letters and for screen readers. */ lang?: string; /** Choices with the same heading sit together. */ group?: string; /** A picture for the row. Lists that have them are roomier. */ mark?: ReactNode };
type Props<T extends string> = {
  label: string; value: T; options: Choice<T>[]; onChange: (value: T) => void; disabled?: boolean;
  /** For screen readers, when the label alone doesn't say what it changes. */
  hint?: string;
  /** Takes a whole row on a phone. */
  wide?: boolean;
};

/** The languages voices speak, each in its own letters. */
export const tongues: Choice<Language>[] = languageCodes.map((c) => c === "en-IN" ? { value: c, name: "English" } : { value: c, name: languages[c].own, lang: languages[c].html, note: languages[c].name });
export const captionTongues: Choice<Language | CaptionOnly | "">[] = [
  { value: "", name: "As spoken" },
  ...tongues.map((t) => ({ ...t, group: "Voices and captions" })),
  ...captionOnlyCodes.map((c) => ({ value: c, name: captionOnly[c].own, lang: captionOnly[c].html, note: captionOnly[c].name, group: "Captions only" })),
];

const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const full = (o: Choice<string>) => (o.note ? `${o.name}, ${o.note}` : o.name);

/** One choice from a few. Two choices are both shown. More open in a list, with a search box when the list is long. */
export function Pick<T extends string>(props: Props<T>) {
  return props.options.length === 2 ? <Either {...props} /> : <Menu {...props} />;
}

function Either<T extends string>({ label, value, options, onChange, disabled, hint, wide }: Props<T>) {
  const id = useId();
  return (
    <div className="pick" data-wide={wide || undefined} role="radiogroup" aria-label={hint ?? label}>
      <span aria-hidden="true">{label}</span>
      <div className="either">
        {options.map((o) => <label key={o.value}><input type="radio" name={id} checked={value === o.value} disabled={disabled} onChange={() => onChange(o.value)} /><span lang={o.lang}>{o.name}</span></label>)}
      </div>
    </div>
  );
}

function Menu<T extends string>({ label, value, options, onChange, disabled, hint, wide }: Props<T>) {
  const id = useId(), trigger = useRef<HTMLButtonElement>(null), layer = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null), search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<"" | "pointer" | "keys">(""), [query, setQuery] = useState(""), [active, setActive] = useState(0), typed = useRef({ text: "", at: 0 });
  const roomy = options.some((o) => o.mark), long = options.length > 9, asked = plain(query.trim()), shown = asked ? options.filter((o) => plain(full(o)).includes(asked)) : options;
  const chosen = options.find((o) => o.value === value) ?? options[0], here = Math.min(active, shown.length - 1);

  const show = (how: "pointer" | "keys") => { if (disabled) return; setQuery(""); setActive(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(how); };
  const close = () => { setOpen(""); trigger.current?.focus({ preventScroll: true }); };
  const take = (o?: Choice<T>) => { if (!o) return; close(); if (o.value !== value) onChange(o.value); };

  // The top layer keeps the list above panels that cut off what's inside them.
  useLayoutEffect(() => {
    if (!open) return;
    const l = layer.current!, box = sheet.current!, place = () => {
      const view = window.visualViewport, high = view?.height ?? innerHeight, from = view?.offsetTop ?? 0;
      box.style.cssText = "";
      if (matchMedia("(max-width: 34rem)").matches) { box.style.bottom = `${Math.max(0, innerHeight - high - from)}px`; box.style.maxHeight = `${high * 0.72}px`; return; }
      const at = trigger.current!.getBoundingClientRect(), below = high - at.bottom - 18, above = at.top - 18, tall = roomy ? 440 : 384, wanted = Math.min(box.scrollHeight, tall), up = below < (roomy ? Math.min(wanted, 300) : wanted) && above > below;
      const width = Math.min(Math.max(at.width, roomy ? 312 : options.some((o) => o.note) ? 272 : 200), innerWidth - 24);
      box.style.width = `${width}px`; box.style.maxHeight = `${Math.min(tall, Math.max(160, up ? above : below))}px`;
      box.style.left = `${Math.min(Math.max(12, at.left), innerWidth - width - 12)}px`;
      if (up) box.style.bottom = `${innerHeight - at.top + 6}px`; else box.style.top = `${at.bottom + 6}px`;
      box.dataset.up = String(up);
    };
    l.showPopover?.(); place();
    list.current!.querySelector("[data-active]")?.scrollIntoView({ block: "center" });
    // On a touch screen the keyboard would cover half the list, so it waits until the search box is touched.
    (search.current && matchMedia("(pointer: fine)").matches ? search.current : list.current!).focus({ preventScroll: true });
    const moved = (event: Event) => { if (!l.contains(event.target as Node)) place(); };
    addEventListener("resize", place); addEventListener("scroll", moved, true); window.visualViewport?.addEventListener("resize", place);
    // A panel that pauses for other work takes its open list with it.
    const paused = new MutationObserver(() => { if (trigger.current?.closest("[inert]")) setOpen(""); });
    paused.observe(document.body, { subtree: true, attributeFilter: ["inert"] });
    return () => { paused.disconnect(); removeEventListener("resize", place); removeEventListener("scroll", moved, true); window.visualViewport?.removeEventListener("resize", place); };
  }, [open]); // Not again when the choices are rebuilt, or typing would lose its place.
  useEffect(() => { if (open) list.current?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest" }); }, [here, open]);

  const jump = (letter: string, from: number) => {
    const now = Date.now(), text = now - typed.current.at < 700 ? typed.current.text + letter : letter;
    typed.current = { text, at: now };
    const starts = (o: Choice<T>) => [o.name, o.note ?? ""].some((n) => plain(n).startsWith(plain(text))), next = options.findIndex((o, i) => i > (text.length > 1 ? from - 1 : from) && starts(o)), first = options.findIndex(starts);
    setActive(next >= 0 ? next : first >= 0 ? first : from);
  };
  const keys = (event: KeyboardEvent) => {
    const last = shown.length - 1, to = { ArrowDown: here >= last ? 0 : here + 1, ArrowUp: here <= 0 ? last : here - 1, PageDown: Math.min(last, here + 8), PageUp: Math.max(0, here - 8), ...event.target === search.current ? {} : { Home: 0, End: last } }[event.key];
    event.stopPropagation();
    if (to !== undefined) { event.preventDefault(); setActive(to); }
    else if (event.key === "Enter" || (event.key === " " && event.target !== search.current)) { event.preventDefault(); take(shown[here]); }
    else if (event.key === "Escape") { event.preventDefault(); close(); }
    else if (event.key === "Tab") close();
    else if (event.target !== search.current && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); jump(event.key, here); }
  };
  const row = (o: Choice<T>) => {
    const i = shown.indexOf(o);
    return (
      <div key={o.value} id={`${id}${i}`} role="option" aria-selected={o.value === value} aria-label={full(o)} data-active={i === here || undefined} onPointerMove={() => { if (i !== here) setActive(i); }} onClick={() => take(o)}>
        {o.mark}<span lang={o.lang}>{o.name}</span>{o.note && <small>{o.note}</small>}{o.value === value && <Icon name="done" />}
      </div>
    );
  };
  const groups = [...new Set(shown.map((o) => o.group))], current = shown.length ? `${id}${here}` : undefined;
  return (
    <div className="pick" data-wide={wide || undefined} data-roomy={roomy || undefined}>
      <span aria-hidden="true">{label}</span>
      <button ref={trigger} type="button" className="pick-open" aria-haspopup="listbox" aria-expanded={Boolean(open)} aria-label={`${hint ?? label}: ${full(chosen)}`} disabled={disabled}
        onClick={(event) => show(event.detail ? "pointer" : "keys")} onKeyDown={(event) => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); event.stopPropagation(); show("keys"); } }}>
        {chosen.mark}<span lang={chosen.lang}>{chosen.name}</span>{chosen.note && <small>{chosen.note}</small>}
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
      </button>
      {open && (
        <div ref={layer} className="pick-layer" popover="manual" data-soft={open === "pointer" || undefined} onKeyDown={keys} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
          <div ref={sheet} className="pick-sheet">
            <p aria-hidden="true">{label}</p>
            {long && <input ref={search} className="pick-search" type="text" value={query} placeholder="Search" autoComplete="off" spellCheck={false} role="combobox" aria-label={`Search ${label.toLowerCase()}`} aria-expanded="true" aria-autocomplete="list" aria-controls={`${id}list`} aria-activedescendant={current}
              onChange={(event) => { setQuery(event.target.value); setActive(0); }} />}
            <div ref={list} id={`${id}list`} className="pick-list" role="listbox" tabIndex={-1} aria-label={hint ?? label} aria-activedescendant={current} hidden={!shown.length}>
              {groups.map((g) => g ? <div key={g} role="group" aria-label={g}><b aria-hidden="true">{g}</b>{shown.filter((o) => o.group === g).map(row)}</div> : shown.filter((o) => !o.group).map(row))}
            </div>
            {!shown.length && <p className="pick-none" role="status">Nothing matches &ldquo;{query.trim()}&rdquo;</p>}
          </div>
        </div>
      )}
    </div>
  );
}
