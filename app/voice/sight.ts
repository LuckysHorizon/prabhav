/** What the voice agent can see of a page: its controls by name, and its words. It reads the same labels a screen reader does, so a new button works without being added anywhere. */
export type Control = { el: HTMLElement; kind: "button" | "link" | "box" | "list" | "choice" | "switch" | "slider" | "files"; name: string; /** What it holds, or whether it's on. */ now?: string; off?: boolean };
export type Sight = { path: string; title: string; words: string; controls: Control[] };

const most = 110;
const tidy = (text: string, long: number) => text.replace(/\s+/g, " ").trim().slice(0, long);
/** Text as people see it: nothing that is hidden or only decoration. */
function textOf(el: Element): string {
  let out = "";
  for (const node of el.childNodes) {
    if (node.nodeType === 3) out += node.textContent;
    else if (node instanceof Element && node.getAttribute("aria-hidden") !== "true" && !(node instanceof SVGElement) && !["SCRIPT", "STYLE"].includes(node.tagName)) out += node instanceof HTMLImageElement ? ` ${node.alt} ` : (getComputedStyle(node).display === "inline" ? textOf(node) : ` ${textOf(node)} `);
  }
  return out;
}
export function nameOf(el: HTMLElement): string {
  const by = el.getAttribute("aria-labelledby")?.split(" ").map((id) => document.getElementById(id)).filter((e) => e !== null).map(textOf).join(" ");
  const field = el as HTMLInputElement, tied = "labels" in el ? [...field.labels ?? []].map(textOf).join(" ") : "";
  const own = el.getAttribute("aria-label") || by || tied || (el.matches("input, textarea, select") ? field.placeholder : textOf(el)) || el.title;
  return tidy(own || "", 80);
}
const seen = (el: Element) => el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true }) && !el.closest("[inert], [aria-hidden=true], [data-voice]");

const what = "button, a[href], input, textarea, select, summary, [role=tab], [role=option], [role=menuitem], [role=radio], [role=slider], [contenteditable=true]";
/** The sheet on top, when one is open, because nothing behind it can be used. */
const top = () => [...document.querySelectorAll<HTMLElement>("dialog:modal")].at(-1) ?? document.body;

export function look(): Sight {
  const root = top(), controls: Control[] = [], known = new Set<string>();
  for (const el of root.querySelectorAll<HTMLElement>(what)) {
    if (controls.length >= most) break;
    if (el.closest("[data-voice], [data-person]")) continue;
    const input = el as HTMLInputElement, type = el instanceof HTMLInputElement ? el.type : "";
    if (type === "file") {
      // It's always hidden behind a button, so what counts is whether that button's place is on the page.
      if (el.parentElement?.checkVisibility() && !el.closest("[inert]") && !input.disabled) controls.push({ el, kind: "files", name: `Add ${/video/.test(input.accept) ? "a video" : /pdf|image/.test(input.accept) ? "a picture" : "a file"}`, now: input.multiple ? "several" : undefined });
      continue;
    }
    if (type === "hidden" || el.matches("a[target=_blank], .skip") || !seen(type === "radio" || type === "checkbox" ? el.closest("label") ?? el : el)) continue;
    // Other tools are reached by name, so their links are left out.
    if (el.closest(".bar nav, .dock, #tools, .ed-top .ways-open") || el.matches(".ways-open, [aria-label^='Prabhav, ']")) continue;
    const name = nameOf(el);
    if (!name) continue;
    const off = input.disabled || el.getAttribute("aria-disabled") === "true" || undefined;
    const on = (a: string) => el.getAttribute(a) === "true";
    let kind: Control["kind"] = "button", now: string | undefined;
    if (type === "radio" || el.matches("[role=radio], [role=option], [role=tab]")) { kind = "choice"; now = input.checked || on("aria-checked") || on("aria-selected") ? "chosen" : undefined; const group = el.closest("[role=radiogroup], fieldset"); const label = group?.getAttribute("aria-label") ?? group?.querySelector("legend")?.textContent; if (label) { controls.push({ el, kind, name: tidy(`${label}: ${name}`, 90), now, off }); continue; } }
    else if (type === "checkbox" || el.getAttribute("role") === "switch") { kind = "switch"; now = input.checked || on("aria-checked") ? "on" : "off"; }
    else if (type === "range" || el.getAttribute("role") === "slider") { kind = "slider"; now = `${input.value ?? el.getAttribute("aria-valuenow")} from ${input.min || el.getAttribute("aria-valuemin") || 0} to ${input.max || el.getAttribute("aria-valuemax") || 100}`; }
    else if (el.matches("textarea, [contenteditable=true]") || el instanceof HTMLInputElement) { kind = "box"; now = tidy(input.value ?? el.textContent ?? "", 160) || "empty"; }
    else if (el instanceof HTMLSelectElement) { kind = "list"; now = [...el.options].slice(0, 24).map((o) => o.text).join(", "); }
    else if (el.getAttribute("aria-haspopup") === "listbox") kind = "list";
    else if (el instanceof HTMLAnchorElement) kind = "link";
    else if (on("aria-pressed") || el.getAttribute("aria-current")) now = "on";
    // The same button twice, such as a menu in a header and in a footer, is said once.
    const key = `${kind} ${name} ${now}`;
    if (kind === "link" && known.has(key)) continue;
    known.add(key);
    controls.push({ el, kind, name, now, off });
  }
  return { path: location.pathname, title: tidy(document.title, 80), words: wordsOn(root), controls };
}

/** What the page says: messages first, then what's near the middle of the screen, then the rest. */
function wordsOn(root: HTMLElement): string {
  const notes = [...root.querySelectorAll<HTMLElement>("[role=alert], [role=status]")].filter((el) => !el.closest("[data-voice]")).map((el) => tidy(textOf(el), 200)).filter(Boolean);
  const body = [...root.querySelectorAll<HTMLElement>("h1, h2, h3, p, blockquote, dd, li")]
    .filter((el) => seen(el) && !el.closest("[role=alert], [role=status], button, a, nav, label") && !el.querySelector("p, li, h2, h3, button, a, input, textarea"))
    .map((el) => { const box = el.getBoundingClientRect(); return { text: tidy(textOf(el), 220), far: box.bottom < 0 ? -box.bottom + 400 : Math.max(0, box.top - innerHeight) }; })
    .filter((x) => x.text.length > 1);
  const near = body.filter((x) => !x.far), rest = body.filter((x) => x.far).sort((a, b) => a.far - b.far);
  return [...new Set([...notes.map((n) => `Message: ${n}`), ...[...near, ...rest].map((x) => x.text)])].join("\n").slice(0, 1500);
}
/** Something on the page is still being made. */
/** The page is making something. A spinner says so, and so does a button that reads "Working…". */
export const busy = () => [...document.querySelectorAll<HTMLElement>(".working, [aria-busy=true], button")].some((el) => (el.tagName !== "BUTTON" || el.ariaBusy === "true" || /^\p{Lu}\p{Ll}+ing\b[^.]*…$/u.test(el.textContent.trim())) && el.checkVisibility() && !el.closest("[data-voice]"));
/** How the model reads the controls. The number is what it answers with. */
export const listed = (controls: Control[]) => controls.map((c, i) => `${i + 1}. ${c.kind} "${c.name}"${c.now ? ` (${c.now})` : ""}${c.off ? " [off]" : ""}`).join("\n");
