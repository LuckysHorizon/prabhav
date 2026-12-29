"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { shouldStartTour, tours, type TourPage, type Stop } from "./tours.ts";
import "./tour.css";

/** Starts the walk again. The editor also calls it when the first video is in. */
export const showAround = (again = true) => dispatchEvent(new CustomEvent("prabhav-tour", { detail: again }));
/** Saathi speaks its own walk and moves the cards along with its voice. `n` is the step, or nothing when it is over. */
export type Spoken = { texts: string[]; language: string; n: number } | null;
export const showSpoken = (walk: Spoken) => dispatchEvent(new CustomEvent("prabhav-spoken", { detail: walk }));
/** Someone pressed a button on a spoken card. -1 leaves the walk. */
const pressed = (n: number) => dispatchEvent(new CustomEvent("prabhav-spoken-step", { detail: n }));
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
type Box = { x: number; y: number; w: number; h: number };

/** Everything on the screen that a stop points at, as one box. */
function around(at: string): Box | null {
  const all = [...document.querySelectorAll(at)].filter((el) => el.checkVisibility()).map((el) => el.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1);
  if (!all.length) return null;
  const x = Math.min(...all.map((r) => r.left)), y = Math.min(...all.map((r) => r.top));
  return { x, y, w: Math.max(...all.map((r) => r.right)) - x, h: Math.max(...all.map((r) => r.bottom)) - y };
}

/** The first place where the card covers nothing it's talking about. On a phone, that's the bottom or the top. */
function placed(b: Box, w: number, h: number): [number, number] {
  const W = innerWidth, H = innerHeight, gap = 22, edge = 12, fit = (n: number, size: number, room: number) => Math.max(edge, Math.min(n, room - size - edge));
  if (W < 700) return [(W - w) / 2, b.y + b.h + gap + h > H - edge && b.y > h + gap + edge ? (b.y + b.h + 10 > H - h - edge ? Math.max(edge, b.y - h - gap) : H - h - edge) : H - h - edge];
  if (b.x + b.w + gap + w < W - edge) return [b.x + b.w + gap, fit(b.y + b.h / 2 - h / 2, h, H)];
  if (b.x - gap - w > edge) return [b.x - gap - w, fit(b.y + b.h / 2 - h / 2, h, H)];
  if (b.y + b.h + gap + h < H - edge) return [fit(b.x + b.w / 2 - w / 2, w, W), b.y + b.h + gap];
  return [fit(b.x + b.w / 2 - w / 2, w, W), Math.max(edge, b.y - gap - h)];
}

/** An example that writes itself. It's read out whole. */
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (still()) { setN(text.length); return; }
    const id = setInterval(() => setN((now) => { if (now >= text.length) clearInterval(id); return now + 1; }), 38);
    return () => clearInterval(id);
  }, [text]);
  return <p className="tour-say"><span className="ways-new">For example: {text}</span><span aria-hidden="true">{text.slice(0, n)}<i /><span>{text.slice(n)}</span></span></p>;
}

/**
 * A cursor walks a new user through the tool, one card at a time. It starts by itself the first time, and again from Help.
 * On Saathi it lies over the page without taking any taps, since the people it's for may never see it.
 */
export function Tour({ here }: { here: TourPage }) {
  const [walk, setWalk] = useState<{ stops: Stop[]; n: number; key: string; language?: string } | null>(null);
  const box = useRef<HTMLDivElement & HTMLDialogElement>(null), card = useRef<HTMLDivElement>(null), hole = useRef<HTMLDivElement>(null), hand = useRef<HTMLDivElement>(null), next = useRef<HTMLButtonElement>(null);
  const gentle = here === "saathi", stop = walk?.stops[walk.n];

  const end = useCallback(() => setWalk((now) => {
    if (now) try { localStorage.setItem(now.key, "seen"); } catch { /* It may be shown again. */ }
    return null;
  }), []);

  useEffect(() => {
    if (gentle) {
      const walkOn = (event: Event) => {
        const to = (event as CustomEvent<Spoken>).detail;
        setWalk(to && { stops: to.texts.map((text, i) => ({ at: tours.saathi[i % tours.saathi.length].at, title: "", text })), n: to.n, key: "", language: to.language });
      };
      addEventListener("prabhav-spoken", walkOn);
      return () => removeEventListener("prabhav-spoken", walkOn);
    }
    const begin = (again: boolean) => {
      const part = here === "editor" && around(".ed-blank") ? "blank" : here, key = `prabhav-tour-${part}`;
      // Without storage it would come back on every visit, so then it only starts from Help.
      if (!shouldStartTour(key, again, k => localStorage.getItem(k))) return;
      if (!again && document.querySelector("dialog[open]:not(.tour), :popover-open:not(.tour)")) return;
      const stops = tours[part].filter((s) => around(s.at));
      if (stops.length) setWalk({ stops, n: 0, key });
    };
    const ask = (event: Event) => begin(Boolean((event as CustomEvent).detail));
    addEventListener("prabhav-tour", ask);
    // The sample is on its way, and the editor says when it's in.
    // The first page a newcomer opens has one button, so nothing is explained there until they ask.
    const id = location.hash === "#sample" || here === "make" ? 0 : setTimeout(() => begin(false), 900);
    return () => { clearTimeout(id); removeEventListener("prabhav-tour", ask); };
  }, [here, gentle]);

  const on = Boolean(walk);
  useEffect(() => {
    const el = box.current;
    if (!on || !el) return;
    if (gentle) { el.showPopover(); return; }
    el.showModal();
    next.current?.focus({ preventScroll: true });
    return () => { if (el.open) el.close(); };
  }, [on, gentle, end]);

  // The spotlight and the cursor glide to each stop, and stay with it if the page moves.
  const seat = useRef<number[] | null>(null);
  useEffect(() => {
    if (!on) seat.current = null;
    if (!stop) return;
    const b = around(stop.at);
    if (b && !gentle) {
      const room = innerHeight - (innerWidth < 700 ? (card.current?.offsetHeight ?? 0) + 34 : 0), top = 84;
      if (b.y < top || b.y + b.h > room) window.scrollBy({ top: b.y - Math.max(top, (room - b.h) / 2), behavior: still() ? "instant" : "smooth" });
    }
    let id = 0, last = performance.now();
    const calm = still();
    hand.current?.removeAttribute("data-there");
    const frame = (time: number) => {
      id = requestAnimationFrame(frame);
      const to = around(stop.at), c = card.current;
      if (!to || !c || !hole.current || !hand.current) return;
      const pad = gentle ? 14 : 7, h = Math.min(to.h, innerHeight - Math.max(0, to.y) - 8);
      const goal = [to.x - pad, to.y - pad, to.w + pad * 2, h + pad * 2, to.x + Math.min(to.w * 0.62, 210), to.y + Math.min(h * 0.66, 120), ...placed({ ...to, h }, c.offsetWidth, c.offsetHeight)];
      const first = !seat.current, k = calm || first ? 1 : 1 - Math.exp(-Math.min(50, time - last) / 95);
      last = time;
      const at = seat.current ??= [...goal.slice(0, 4), innerWidth * 0.5, innerHeight * 0.85, ...goal.slice(6)];
      goal.forEach((g, i) => { at[i] = Math.abs(g - at[i]) < 0.3 ? g : at[i] + (g - at[i]) * (first && !calm ? 0 : k); });
      hole.current.style.cssText = `transform: translate(${at[0]}px, ${at[1]}px); width: ${at[2]}px; height: ${at[3]}px`;
      hand.current.style.transform = `translate(${at[4]}px, ${at[5]}px)`;
      c.style.transform = `translate(${at[6]}px, ${at[7]}px)`;
      hand.current.toggleAttribute("data-there", Math.hypot(goal[4] - at[4], goal[5] - at[5]) < 4);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [on, stop, gentle]);

  if (!walk || !stop) return null;
  const { stops, n } = walk, leave = gentle ? () => pressed(-1) : end, go = (to: number) => { if (gentle) { pressed(to >= stops.length ? -1 : to); return; } if (to >= stops.length) end(); else if (to >= 0) setWalk({ ...walk, n: to }); };
  const inside = (
    <>
      <div ref={hole} className="tour-hole" aria-hidden="true" />
      <div ref={hand} className="tour-hand" aria-hidden="true"><i key={n} /><svg viewBox="0 0 20 22"><path d="M2 1.5 18 9.2l-7 2.1-3.4 7.2Z" /></svg></div>
      <div ref={card} className="tour-card">
        <div aria-live={gentle ? "off" : "polite"} lang={walk.language}>
          {stop.title && <h2 id="tour-title">{stop.title}</h2>}
          <p id="tour-text">{stop.text}</p>
          {stop.say && <Typed key={stop.say} text={stop.say} />}
        </div>
        <footer>
          {stops.length > 1 && <button type="button" className="tour-skip" onClick={leave}>Skip</button>}
          {stops.length > 1 && <span>{n + 1} of {stops.length}</span>}
          {n > 0 && <button type="button" className="tour-back" onClick={() => go(n - 1)}>Back</button>}
          <button ref={next} type="button" className="tour-next" onClick={() => go(n + 1)}>{n + 1 === stops.length ? "Got it" : "Next"}</button>
        </footer>
      </div>
    </>
  );
  if (gentle) return <div ref={box} className="tour" data-gentle popover="manual" role="region" aria-label="How Saathi works">{inside}</div>;
  return (
    <dialog ref={box} className="tour" aria-labelledby="tour-title" aria-describedby="tour-text" onClose={end} onKeyDown={(event) => {
      // The editor's own shortcuts stay out of it.
      event.stopPropagation();
      if (event.key === "ArrowRight") go(Math.min(n + 1, stops.length - 1));
      if (event.key === "ArrowLeft") go(n - 1);
    }}>{inside}</dialog>
  );
}
