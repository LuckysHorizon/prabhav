"use client";

import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { Icon, type IconName } from "../studio/icons.tsx";

export type Choice = { icon: IconName; name: string; keys?: string; off?: boolean; bad?: boolean; run: () => void };

/** What can be done with the thing under the pointer. Opens on a right-click, a long press, or Shift F10. Adapted from Context Menu by affectUI (MIT). */
export function ClipMenu({ label, x, y, choices, onClose }: { label: string; x: number; y: number; choices: Choice[]; /** `back` is true when the focus should return to where it was. */ onClose: (back: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null), close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    const el = box.current!;
    el.showPopover();
    // Kept inside the window, and grown from the pointer.
    const { offsetWidth: w, offsetHeight: h } = el, left = x + w + 8 > innerWidth ? Math.max(8, x - w) : x, top = y + h + 8 > innerHeight ? Math.max(8, y - h) : y;
    Object.assign(el.style, { left: `${left}px`, top: `${top}px`, transformOrigin: `${x - left}px ${y - top}px` });
    el.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus({ preventScroll: true });
    const away = (event: Event) => { if (!(event.target instanceof Node) || !el.contains(event.target)) close.current(false); };
    addEventListener("pointerdown", away, true); addEventListener("resize", away); addEventListener("wheel", away, { capture: true, passive: true }); addEventListener("blur", away);
    return () => { removeEventListener("pointerdown", away, true); removeEventListener("resize", away); removeEventListener("wheel", away, true); removeEventListener("blur", away); };
  }, [x, y]);
  const keys = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (event.key === "Escape" || event.key === "Tab") { event.preventDefault(); onClose(true); return; }
    const all = [...box.current!.querySelectorAll<HTMLElement>('[role="menuitem"]')], now = all.indexOf(document.activeElement as HTMLElement);
    const to = event.key === "ArrowDown" ? (now + 1) % all.length : event.key === "ArrowUp" ? (now - 1 + all.length) % all.length : event.key === "Home" ? 0 : event.key === "End" ? all.length - 1
      : event.key.length === 1 && event.key !== " " ? [...all.keys()].map((i) => (now + 1 + i) % all.length).find((i) => all[i].dataset.name!.toLowerCase().startsWith(event.key.toLowerCase())) ?? -1 : -1;
    if (to >= 0) { event.preventDefault(); all[to].focus(); }
  };
  return (
    <div ref={box} popover="manual" className="ed-clipmenu" role="menu" aria-label={label} onKeyDown={keys} onContextMenu={(event) => event.preventDefault()}>
      {choices.map((c) => (
        <button key={c.name} type="button" role="menuitem" tabIndex={-1} data-name={c.name} data-bad={c.bad || undefined} aria-disabled={c.off || undefined}
          onPointerMove={(event) => { if (document.activeElement !== event.currentTarget) event.currentTarget.focus({ preventScroll: true }); }} onClick={() => { if (c.off) return; onClose(true); c.run(); }}>
          <Icon name={c.icon} /><span>{c.name}</span>{c.keys && <kbd aria-hidden="true">{c.keys}</kbd>}
        </button>
      ))}
    </div>
  );
}
