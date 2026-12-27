import type { Move } from "../../lib/pilot.ts";
import { busy, look, nameOf, type Control } from "./sight.ts";

/** The agent's hands: they use a page's controls the way a person would, where everyone can see it. */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** These can't be taken back, so a person says yes first, whatever the model thinks. In the editor most things have an Undo. */
export const risky = (c: Control, path: string) => c.kind !== "box" && (path === "/editor" ? /new project|\breplace|start over|forget/i : /\b(delete|remove|clear|forget|discard|replace|start over)\b|new project/i).test(c.name);
/** A finished video that hasn't been downloaded is gone once the page is left. */
let kept = "";
const made = () => [...document.querySelectorAll<HTMLAnchorElement>("a[download]")].filter((a) => a.checkVisibility() && a.href.startsWith("blob:")).map((a) => a.href).join();
export const wouldLose = () => { const now = made(); return Boolean(now) && now !== kept; };
export const noteSaves = () => {
  const saved = (event: Event) => { if ((event.target as Element).closest?.("a[download]")) kept = made(); };
  document.addEventListener("click", saved, true);
  return () => document.removeEventListener("click", saved, true);
};

/** Shows where the hand is going, then waits until it's there. */
async function point(el: HTMLElement, onPoint: (box: DOMRect | null) => void) {
  const shown = el.matches("input[type=radio], input[type=checkbox], input[type=file]") ? el.closest("label") ?? el.parentElement ?? el : el, at = shown.getBoundingClientRect();
  if (at.top < 70 || at.bottom > innerHeight - 110) { shown.scrollIntoView({ block: "center", behavior: "instant" }); await wait(80); }
  onPoint(shown.getBoundingClientRect());
  await wait(calm() ? 60 : 430);
}
const fill = (el: HTMLElement, text: string) => {
  if (!("value" in el)) { el.focus(); el.textContent = text; el.dispatchEvent(new InputEvent("input", { bubbles: true })); return; }
  const kind = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  el.focus({ preventScroll: true });
  Object.getOwnPropertyDescriptor(kind.prototype, "value")!.set!.call(el, text);
  el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
};
const plain = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
/** The option someone means: the same words first, then one that holds them. */
export function best(names: string[], asked: string): number {
  const want = plain(asked), all = names.map(plain);
  const same = all.findIndex((n) => n === want || n.split(" ").includes(want));
  return same >= 0 ? same : all.findIndex((n) => Boolean(n) && (n.includes(want) || want.includes(n)));
}

async function choose(el: HTMLElement, asked: string) {
  if (el instanceof HTMLSelectElement) {
    const names = [...el.options].map((o) => o.text), at = best(names, asked);
    if (at < 0) throw new Error(`There is no "${asked}" in this list. It has: ${names.slice(0, 30).join(", ")}.`);
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(el, el.options[at].value);
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }
  el.click();
  let options: HTMLElement[] = [];
  for (let i = 0; i < 20 && !options.length; i++) { await wait(40); options = [...document.querySelectorAll<HTMLElement>(".pick-layer [role=option]")]; }
  const names = options.map(nameOf), at = best(names, asked);
  await wait(calm() ? 0 : 320);
  if (at >= 0) { options[at].click(); return; }
  document.querySelector(".pick-list")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  throw new Error(`There is no "${asked}" in this list. It has: ${names.slice(0, 30).join(", ")}.`);
}

export type Tools = { go: (path: string) => void; back: () => void; file: (n: number) => Promise<File>; onPoint: (box: DOMRect | null) => void };

/** Takes one step, and says in a few words what was done. It throws with the reason when it couldn't. */
export async function take(step: Move, controls: Control[], tools: Tools): Promise<string> {
  const c = controls[step.at], el = c?.el;
  if (["press", "type", "choose", "open"].includes(step.do)) {
    if (!el?.isConnected) throw new Error(`"${c?.name}" is no longer on the page.`);
    if ((el as HTMLInputElement).disabled) throw new Error(`"${c.name}" can't be used yet.`);
    await point(el, tools.onPoint);
  }
  switch (step.do) {
    case "go": {
      const path = step.text === "home" ? "/" : `/${step.text}`, from = location.pathname;
      if (from === path) return "This tool is already open.";
      if (step.text === "back") tools.back(); else tools.go(path);
      for (let i = 0; i < 100 && location.pathname === from; i++) await wait(80);
      if (location.pathname === from) throw new Error("That page didn't open.");
      await wait(350);
      return `Opened ${location.pathname}.`;
    }
    case "press": el.click(); return `Pressed "${c.name}".`;
    case "type": fill(el, step.text); return `Wrote "${step.text.slice(0, 200)}" in "${c.name}".`;
    case "choose": await choose(el, step.text); return `Chose ${step.text} in "${c.name.split(":")[0]}".`;
    case "open": {
      const input = el as HTMLInputElement, files = new DataTransfer(), numbers = (step.text.match(/\d+/g) ?? []).map(Number);
      for (const n of input.multiple ? numbers : numbers.slice(0, 1)) files.items.add(await tools.file(n - 1));
      input.files = files.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return `Added ${[...files.files].map((f) => f.name).join(", ")}.`;
    }
    case "scroll": {
      if (el) { await point(el, tools.onPoint); return `Showed "${c.name}".`; }
      const by = { up: -innerHeight * 0.75, down: innerHeight * 0.75, top: -1e6, bottom: 1e6 }[step.text] ?? 0;
      scrollBy({ top: by, behavior: calm() ? "instant" : "smooth" });
      await wait(450);
      return `Scrolled ${step.text}.`;
    }
    case "play": case "pause": {
      const all = [...document.querySelectorAll<HTMLMediaElement>("video, audio")].filter((m) => m.checkVisibility() && !m.muted && m.closest("[aria-hidden=true]") === null);
      const film = all.find((m) => !m.paused) ?? all.at(-1);
      if (film) { if (step.do === "play") await film.play(); else film.pause(); return step.do === "play" ? "It's playing." : "Paused."; }
      const button = look().controls.find((b) => b.kind === "button" && new RegExp(`^${step.do}\\b`, "i").test(b.name));
      if (!button) throw new Error(`There is nothing to ${step.do} here.`);
      button.el.click();
      return `Pressed "${button.name}".`;
    }
    default: return "";
  }
}

/** Waits until the page has stopped changing, and then until it has finished its work. Says how long the work took. */
export async function still(signal: AbortSignal, onWork: () => void): Promise<number> {
  let last = performance.now();
  const began = last, seen = new MutationObserver((list) => { if (list.some((m) => !(m.target instanceof Element && m.target.closest("[data-voice]")))) last = performance.now(); });
  seen.observe(document.body, { childList: true, subtree: true });
  try {
    while (!signal.aborted && performance.now() - last < 320 && performance.now() - began < 2500) await wait(60);
    if (!busy()) await wait(200);
    if (!busy()) return 0;
    const from = performance.now();
    onWork();
    // Work often goes from one part to the next, with a breath between them.
    for (let quiet = 0; !signal.aborted && quiet < 5 && performance.now() - from < 8 * 60_000;) { await wait(200); quiet = busy() ? 0 : quiet + 1; }
    return (performance.now() - from) / 1000;
  } finally { seen.disconnect(); }
}
/** Stops what the page is making, by its own button. */
export const halt = () => look().controls.find((c) => c.kind === "button" && !c.off && /^(stop|cancel)\b/i.test(c.name))?.el.click();
/** Brings what was just made into view, because the work often ends further down the page. */
export function showMade() {
  const film = [...document.querySelectorAll<HTMLElement>("main video, main audio, main a[download]")].filter((e) => e.checkVisibility() && !e.closest("[aria-hidden=true]")).at(0), at = film?.getBoundingClientRect();
  if (at && (at.top < 0 || at.bottom > innerHeight - 100)) film!.scrollIntoView({ block: at.height > innerHeight - 220 ? "start" : "center", behavior: calm() ? "instant" : "smooth" });
}
/** A first-visit walk would lie over everything, so it steps aside for the agent. */
export const clearWalk = () => document.querySelectorAll<HTMLDialogElement>("dialog.tour[open]").forEach((d) => d.close());

let checked = 0, loud = false;
/** The page itself is making sound, so only a clearly louder voice counts. */
export function playing(): boolean {
  const now = performance.now();
  if (now - checked < 250) return loud;
  checked = now;
  loud = [...document.querySelectorAll<HTMLMediaElement>("video, audio")].some((m) => !m.paused && !m.muted && m.volume > 0) || [...document.querySelectorAll("button[aria-label^=Pause]")].some((b) => /^pause( the video)?$/i.test(b.getAttribute("aria-label")!) && b.checkVisibility());
  return loud;
}
