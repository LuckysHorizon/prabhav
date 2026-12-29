"use client";

import { useRouter } from "next/navigation";
import { letGo, unsaved } from "../finish.tsx";
import { useEffect, useRef, useState } from "react";
import type { Move, Plan } from "../../lib/pilot.ts";
import { spoken } from "../../lib/shelf.ts";
import { languageCodes, languages, type Language } from "../../lib/types.ts";
import { places } from "../places.ts";
import { json, send } from "../editor/jobs.ts";
import { keepEar, type Hold, type OpenEar } from "../saathi/ears.ts";
import phrases from "../saathi/phrases.json";
import { chooseFolder, lastFolder, opensFolders, practice, shelfOf, type Shelf } from "../saathi/shelf.ts";
import { speaker } from "../saathi/sounds.ts";
import { isEcho } from "../saathi/turns.ts";
import { Icon } from "../studio/icons.tsx";
import { quiet } from "../studio/record.ts";
import { clearWalk, halt, noteSaves, playing, risky, showMade, still, take, wouldLose } from "./hands.ts";
import { look, type Sight } from "./sight.ts";
import { Sun } from "./orb.tsx";
import { SiriWave } from "../show/waves.tsx";

type Phrase = keyof (typeof phrases)["en-IN"];
/** ready: waiting for a voice. hearing: someone is talking. off: the microphone is closed, and typing still works. */
type Mode = "waking" | "ready" | "hearing" | "thinking" | "acting" | "working" | "asking" | "folder" | "off";
type Did = { id: number; text: string; state: "now" | "done" | "failed" };
const shown: Record<Mode, string> = { waking: "Waking up", ready: "Listening", hearing: "Listening", thinking: "Thinking", acting: "Working on it", working: "The page is making it", asking: "Yes or no?", folder: "One tap needed", off: "Microphone off" };
/** Looks at the page for one request, and minutes of silence before the microphone closes. */
const looks = 8, idle = 3;
/** Things to say, for each tool. */
const ideas: Record<string, string[]> = {
  "/": ["Make a Short about my tea stall", "Change my video to Tamil", "What can I do here?"],
  "/editor": ["Add captions in Telugu", "Cut the pauses", "Export it"],
  "/shorts": ["Use the sample clips and make a film pitch", "Make it in Hindi"],
  "/revoice": ["Use the sample and make it speak Tamil", "Use a man’s voice"],
  "/message": ["Write: I reached home, don’t worry", "Say it in Tamil", "Make it"],
  "/studio": ["Write a scene where two brothers meet after ten years", "Make it Tamil"],
  "/rehearse": ["Set up the last bus scene in Hindi"],
  "/describe": ["Use the sample and describe it in Tamil"],
  "/access": ["Use the sample and tell me what’s missing"],
};

const inText = async (wav: Blob) => {
  const bytes = new Uint8Array(await wav.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
};
/** What a step looks like in the list, in the words of the page. */
const told = (s: Move, sight: Sight) => {
  const name = sight.controls[s.at]?.name ?? "", short = name.length > 34 ? `${name.slice(0, 32)}…` : name;
  switch (s.do) {
    case "go": return s.text === "home" ? "Open the home page" : s.text === "back" ? "Go back" : `Open ${places.find((p) => p.id === s.text)?.name ?? s.text}`;
    case "type": return `Write “${s.text.length > 30 ? `${s.text.slice(0, 28)}…` : s.text}”`;
    case "choose": return `Choose ${s.text}`;
    case "open": return "Add the video";
    case "scroll": return name ? `Show ${short}` : `Scroll ${s.text}`;
    case "play": return "Play it";
    case "pause": return "Pause it";
    case "press": return short.replace(/^[^:]{1,60}: /, "");
    default: return "";
  }
};

export function Agent({ path, onClose }: { path: string; onClose: () => void }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("waking"), [heard, setHeard] = useState(""), [line, setLine] = useState(""), [language, setLanguage] = useState<Language>("en-IN");
  const [did, setDid] = useState<Did[]>([]), [spot, setSpot] = useState<{ x: number; y: number; w: number; h: number; key: number } | null>(null);
  const [typing, setTyping] = useState(false), [typed, setTyped] = useState(""), [fresh, setFresh] = useState(true), [what, setWhat] = useState("");
  const top = useRef<HTMLDivElement>(null), voice = useRef(0), files = useRef<HTMLInputElement>(null);
  // The conversation runs across many waits and pages, so it reads what is true now from here.
  const now = useRef({
    mode: "waking" as Mode, language: "en-IN" as Language, sounds: null as ReturnType<typeof speaker> | null, ear: null as OpenEar | null, gone: false, lent: false, wantsEar: true,
    turn: 0, task: null as AbortController | null, goal: "", done: [] as string[], past: [] as { they: string; saathi: string }[], last: "", lastVoice: 0,
    shelf: null as Shelf | null, asked: null as { yes: () => void } | null, before: "ready" as Mode, cut: "", paused: [] as HTMLMediaElement[], count: 0, talking: Promise.resolve(true) as Promise<boolean>,
  });
  const go = (next: Mode) => { now.current.mode = next; setMode(next); };
  /** Where it waits for the next request. */
  const rest = () => go(now.current.ear ? "ready" : "off");

  useEffect(() => {
    const s = now.current;
    s.gone = false;
    s.sounds = speaker();
    s.sounds.wake();
    clearWalk();
    try {
      const kept = localStorage.getItem("saathi-language"), known = navigator.languages.map((l) => languageCodes.find((c) => l.toLowerCase().startsWith(languages[c].html))).find(Boolean);
      s.language = languageCodes.find((c) => c === kept) ?? known ?? "en-IN";
      setLanguage(s.language);
    } catch { /* Private windows may refuse storage. */ }
    lastFolder(false).then((f) => { if (f && f !== "ask" && f.items.length) s.shelf = f; });
    const lent = (event: Event) => { s.lent = (event as CustomEvent<boolean>).detail; if (s.lent) { shut(); if (s.mode === "ready" || s.mode === "hearing") go("off"); } else if (s.wantsEar) arm().then((yes) => { if (yes && s.mode === "off") go("ready"); }); };
    const seen = () => { if (document.hidden) { shut(); if (s.mode === "ready" || s.mode === "hearing") go("off"); } else if (s.wantsEar && !s.lent) arm().then((yes) => { if (yes && s.mode === "off") go("ready"); }); };
    const keys = (event: KeyboardEvent) => { if (event.key === "Escape" && ["acting", "working", "thinking"].includes(s.mode) && !document.querySelector("dialog:modal")) stopAll(); };
    addEventListener("prabhav-mic", lent); document.addEventListener("visibilitychange", seen); addEventListener("keydown", keys);
    const saves = noteSaves();
    const clock = setInterval(() => {
      if (s.mode !== "ready" || s.sounds?.sounding() || playing()) s.lastVoice = performance.now();
      else if (s.ear && performance.now() - s.lastVoice > idle * 60_000) sleep();
    }, 5000);
    hello();
    return () => { s.gone = true; s.turn++; s.task?.abort(); clearInterval(clock); saves(); removeEventListener("prabhav-mic", lent); document.removeEventListener("visibilitychange", seen); removeEventListener("keydown", keys); s.ear?.close(); s.ear = null; s.sounds?.close(); };
  }, []);
  // A new tool's first-visit walk would cover what the agent is about to use.
  useEffect(() => { const id = setInterval(clearWalk, 300), end = setTimeout(() => clearInterval(id), 2500); return () => { clearInterval(id); clearTimeout(end); }; }, [path]);

  // An open sheet lies above everything, so the agent's bar goes on top of it again.
  useEffect(() => {
    const rise = () => { const el = top.current; if (!el?.isConnected) return; if (el.matches(":popover-open")) el.hidePopover(); el.showPopover(); };
    rise();
    const sheets = new MutationObserver((list) => { if (list.some((m) => m.target instanceof HTMLDialogElement && m.target.open)) rise(); });
    sheets.observe(document.body, { subtree: true, attributeFilter: ["open"] });
    return () => sheets.disconnect();
  }, []);

  async function hello() {
    const s = now.current, asking = setTimeout(() => { if (!s.gone && s.mode === "waking") setLine("Choose Allow when your browser asks for the microphone. Then just talk."); }, 900), ok = await arm();
    clearTimeout(asking);
    // They may have typed something while the browser was asking.
    if (s.gone || s.mode !== "waking") return;
    if (!ok) { go("off"); setTyping(true); setLine("I can’t hear you, because the microphone is blocked. Allow it in the address bar, or type to me."); return; }
    go("ready");
    fixed("agentHello");
  }

  /** What the open microphone may do at this moment. */
  function hold(): Hold {
    const s = now.current;
    if (s.gone || s.lent || document.hidden || s.mode === "thinking" || s.mode === "waking") return "shut";
    if (s.mode === "hearing") return "open";
    return s.sounds!.sounding() || playing() ? "guarded" : "open";
  }
  function shut() { const s = now.current; s.ear?.close(); s.ear = null; }
  async function arm(): Promise<boolean> {
    const s = now.current;
    if (s.ear) return true;
    if (s.lent) return false;
    try {
      const ear = await keepEar({
        hold, onLevel: (level) => { voice.current = level; },
        onStart: (over) => {
          s.lastVoice = performance.now();
          s.before = s.mode;
          s.cut = over ? `${s.last} ${playing() ? look().words : ""}` : "";
          // What was playing goes on again if this wasn't meant for the agent.
          s.paused = [...document.querySelectorAll<HTMLMediaElement>("video, audio")].filter((m) => !m.paused && !m.muted);
          s.paused.forEach((m) => m.pause());
          if (over) { s.sounds!.stop(); quiet(); }
          if (s.mode !== "acting" && s.mode !== "working") go("hearing");
        },
        onDone: async (wav, over) => {
          if (s.gone) return;
          if (!wav) { back(); return; }
          s.sounds!.signal("heard");
          request({ sound: await inText(wav) }, over);
        },
        onLost: () => { s.ear = null; if (s.mode === "ready" || s.mode === "hearing") go("off"); },
      });
      if (s.gone || s.lent || s.ear) { ear.close(); return Boolean(s.ear); }
      s.ear = ear; s.lastVoice = performance.now();
      return true;
    } catch (error) { console.error(error); return false; }
  }
  /** It wasn't meant for the agent, so everything goes on as it was. */
  function back() {
    const s = now.current;
    s.paused.forEach((m) => { m.play().catch(() => {}); }); s.paused = [];
    if (s.mode === "hearing" || s.mode === "thinking") go(s.before === "hearing" ? "ready" : s.before);
  }
  function sleep() { const s = now.current; s.wantsEar = false; shut(); s.sounds!.signal("missed"); go("off"); }
  async function wakeUp() { const s = now.current; s.wantsEar = true; if (await arm()) { go("ready"); s.sounds!.signal("listen"); } else setLine("The microphone is blocked. Allow it in the address bar, then try again."); }

  /** Plays one thing after another, unless something newer cuts in. */
  async function sayAll(list: { text: string; load: () => Promise<AudioBuffer> }[]) {
    const s = now.current, mine = ++s.turn;
    s.sounds!.stop();
    s.last = list.map((x) => x.text).join(" "); setLine(s.last);
    for (const x of list) {
      try { const sound = await x.load(); if (mine !== s.turn || s.gone || !await s.sounds!.play(sound)) return false; }
      catch { /* The voice failed. The words are on the screen. */ }
      if (mine !== s.turn || s.gone) return false;
    }
    return true;
  }
  const phrase = (id: Phrase) => ({ text: phrases[now.current.language][id], load: () => now.current.sounds!.load(`/saathi/${now.current.language.slice(0, 2)}/${id}.mp3`) });
  const fixed = (...ids: Phrase[]) => sayAll(ids.map(phrase));
  const written = (plan: { say: string; language: Language; signature: string }) => ({ text: plan.say, load: () => voiceOf(plan, now.current.sounds!) });

  function speaksIn(next: Language) {
    const s = now.current;
    if (next === s.language) return;
    s.language = next; setLanguage(next);
    try { localStorage.setItem("saathi-language", next); } catch { /* It lasts for this visit. */ }
  }
  const mark = (text: string, state: Did["state"]) => { const id = ++now.current.count; setDid((all) => [...all.slice(-5), { id, text, state }]); return (to: Did["state"]) => setDid((all) => all.map((d) => d.id === id ? { ...d, state: to } : d)); };

  const names = () => { const s = now.current; return s.shelf ? s.shelf.items.slice(0, 30).map((v) => spoken(v, "en-IN").slice(0, 80)) : practice.items.map((v) => v.name); };
  const ask = (what: { sound?: string; typed?: string; goal?: string }, sight: Sight, open: boolean, signal: AbortSignal) => {
    const s = now.current;
    return send<Plan>("/api/agent", json({
      ...what, language: s.language, open, asked: Boolean(s.asked), done: s.done.slice(-24), past: s.past.slice(-6), videos: names(), own: Boolean(s.shelf),
      page: { path: sight.path, title: sight.title, words: sight.words, controls: sight.controls.map(({ kind, name, now, off }) => ({ kind, name, now, off })) },
    }, signal));
  };

  /** One request, spoken or typed. */
  async function request(what: { sound?: string; typed?: string }, over = false) {
    const s = now.current, wasBusy = s.mode === "acting" || s.mode === "working", old = s.task, mine = new AbortController();
    if (!wasBusy) go("thinking");
    setFresh(false);
    if (what.typed) { setHeard(what.typed); s.sounds!.wake(); }
    clearWalk();
    const sight = look();
    let plan: Plan;
    try { plan = await ask(what, sight, Boolean(what.sound), mine.signal); }
    catch (error) { if (!s.gone) { failed(error); if (wasBusy && s.mode !== "working") go(s.before); } return; }
    if (s.gone) return;
    if (plan.kind === "ignore" || plan.heard && over && isEcho(plan.heard, s.cut)) { s.sounds!.signal("missed"); back(); return; }
    if (plan.kind === "unclear") { back(); if (!wasBusy) { if (s.mode === "thinking") rest(); fixed("freeUnclear"); } return; }
    setHeard(plan.heard); s.paused = [];
    setLine("");
    if (plan.kind === "stop") { stopAll(); return; }
    if (plan.kind === "yes" || plan.kind === "no") { const asked = s.asked; s.asked = null; if (plan.kind === "yes" && asked) asked.yes(); else { rest(); fixed("kept"); } return; }
    // Something new takes the place of what was going on.
    old?.abort(); s.asked = null; s.task = mine; s.goal = plan.heard; s.done = []; setDid([]);
    s.past = [...s.past, { they: plan.heard, saathi: plan.say }].slice(-6);
    speaksIn(plan.language);
    run(plan, sight, mine.signal);
  }

  /** Takes the steps, looks again, and goes on until the request is finished. */
  async function run(first: Plan, seen: Sight, signal: AbortSignal, already = 0) {
    const s = now.current;
    let plan = first, sight = seen, repeated = "", allowed = already, begun = already > 0;
    try {
      for (let i = 0; i < looks; i++) {
        // One line at the start and one at the end. What happens between them can be seen, and speech is what costs the most.
        if (plan.say && plan.signature && !(begun && plan.more)) {
          begun = true; const say = written(plan); s.past.at(-1)!.saathi = plan.say; if (i) await Promise.race([s.talking, new Promise((r) => setTimeout(r, 6000))]); if (signal.aborted) return; s.talking = sayAll([say]); }
        go(plan.steps.length ? "acting" : "thinking");
        let failedStep = false;
        const same = JSON.stringify(plan.steps.map((x) => [x.do, sight.controls[x.at]?.name, x.text]));
        for (const [at, step] of plan.steps.entries()) {
          if (signal.aborted) return;
          if (step.do === "language") { speaksIn(step.text as Language); s.done.push(`Now speaking ${languages[step.text as Language].name}.`); continue; }
          if (step.do === "sleep") { await s.talking; if (!signal.aborted) sleep(); return; }
          if (step.do === "folder") { await s.talking; if (signal.aborted) return; go("folder"); fixed(opensFolders() ? "folder" : "files"); return; }
          const control = sight.controls[step.at], losing = step.do === "go" && (wouldLose() || unsaved());
          if (allowed <= 0 && (losing || step.do === "press" && control && risky(control, location.pathname))) {
            const left = { ...plan, say: "", steps: plan.steps.slice(at) }, was = sight;
            setWhat(losing ? "Leave this page? Your work here isn’t saved." : control.name);
            s.asked = { yes: () => { const next = new AbortController(); s.task = next; go("acting"); run(left, was, next.signal, 1); } };
            await s.talking;
            if (signal.aborted) return;
            go("asking"); fixed("agentSure");
            return;
          }
          allowed--;
          // It never talks over what it plays.
          if (step.do === "play" || step.do === "press" && /^(play|hear)\b/i.test(control?.name ?? "")) { await s.talking; if (signal.aborted) return; }
          const end = mark(told(step, sight), "now");
          try {
            s.done.push(await take(step, sight.controls, {
              go: (to) => { letGo(); router.push(to); }, back: () => { letGo(); router.back(); },
              file: async (n) => { const item = (s.shelf ?? practice).items[n]; if (!item) throw new Error("That video isn't in the list."); return item.file(); },
              onPoint: (box) => setSpot(box && { x: box.left, y: box.top, w: box.width, h: box.height, key: ++s.count }),
            }));
            end("done");
          } catch (error) {
            end("failed"); failedStep = true;
            s.done.push(`Failed: ${told(step, sight)}. ${(error as Error).message}`);
            break;
          }
          if (step !== plan.steps.at(-1)) await new Promise((r) => setTimeout(r, 160));
        }
        setSpot(null);
        if (!plan.steps.length && !plan.more) break;
        // What it wanted wasn't ready. Pages need a moment, for example while they look through new clips.
        if (!plan.steps.length) { s.done.push("The control you wanted couldn't be used yet. Look again."); await new Promise((r) => setTimeout(r, 1500)); }
        const worked = await still(signal, () => { go("working"); s.sounds!.work(); });
        s.sounds!.rest();
        if (signal.aborted) return;
        if (worked > 2.5) showMade();
        if (worked) s.done.push(`The page worked for ${Math.round(worked)} seconds and has finished.`);
        // Short and simple: nothing left to look at. After real work, the person hears how it ended.
        if (!plan.more && !failedStep && worked < 2.5) break;
        // Going round in circles, or out of looks: one last look, only to tell the person where things stand.
        const last = same === repeated && !failedStep || i === looks - 2;
        if (last) s.done.push("These steps are not getting further. Take no more steps. Tell them what is on the page now and what they can do.");
        repeated = same;
        go("thinking");
        sight = look();
        plan = await ask({ goal: s.goal }, sight, false, signal);
        if (last) plan = { ...plan, steps: [], more: false };
        if (signal.aborted) return;
      }
      if (await s.talking || !signal.aborted) { if (signal.aborted) return; rest(); if (s.ear) s.sounds!.signal("listen"); }
    } catch (error) { if (!signal.aborted && !s.gone) failed(error); }
    finally { s.sounds?.rest(); setSpot(null); }
  }
  function failed(error: unknown) {
    const s = now.current, status = (error as { status?: number }).status;
    rest();
    if (status === 429) { fixed("limit"); setLine((error as Error).message); }
    else if (status === 503) { s.sounds!.signal("missed"); setLine("Sarvam is very busy right now. Wait a minute, then say it again."); }
    else { console.error(error); s.sounds!.signal("missed"); setLine((error as Error).message || "Something went wrong. Say it again."); }
  }
  function stopAll() {
    const s = now.current, working = s.mode === "working";
    s.task?.abort(); s.task = null; s.asked = null; s.turn++;
    s.sounds!.stop(); s.sounds!.rest(); quiet(); setSpot(null);
    document.querySelectorAll<HTMLMediaElement>("video, audio").forEach((m) => { if (!m.muted) m.pause(); });
    if (working) halt();
    rest(); setLine("Stopped."); s.sounds!.signal("missed");
  }

  /** Runs straight from a tap, because a browser asks for one before a page may see any file. */
  async function showFolder() {
    const s = now.current;
    s.turn++; s.sounds!.stop();
    if (!opensFolders()) { files.current?.click(); return; }
    try { fixed("folderHow"); const waiting = await lastFolder(true), shelf = waiting && waiting !== "ask" ? waiting : await chooseFolder(); s.turn++; s.sounds!.stop(); got(shelf); }
    catch (error) { failed(error); }
  }
  function got(shelf: Shelf | null) {
    const s = now.current;
    if (!shelf?.items.length) { rest(); setLine(shelf ? "There are no videos in that folder." : "No folder was chosen."); return; }
    s.shelf = shelf;
    const next = new AbortController(), task = s.goal;
    s.task = next; s.done.push(`They showed the folder. It has ${shelf.items.length} videos, now listed.`);
    go("thinking");
    const sight = look();
    ask({ goal: task || "Show me my videos" }, sight, false, next.signal).then((plan) => { if (!next.signal.aborted) run(plan, sight, next.signal); }, failed);
  }
  const answer = (yes: boolean) => { const s = now.current, asked = s.asked; s.asked = null; s.turn++; s.sounds!.stop(); if (yes) asked?.yes(); else { rest(); fixed("kept"); } };

  const working = mode === "acting" || mode === "working" || mode === "thinking", list = did.slice(-4);
  return (
    <div ref={top} className="va" popover="manual" data-voice data-dark={path === "/editor" || undefined} data-mode={mode}>
      {spot && <div className="va-spot" aria-hidden="true" style={{ transform: `translate(${spot.x - 6}px, ${spot.y - 6}px)`, width: spot.w + 12, height: spot.h + 12 }} />}
      <div className="va-hand" aria-hidden="true" data-on={spot ? true : undefined} style={{ transform: spot ? `translate(${spot.x + Math.min(spot.w * 0.6, 200)}px, ${spot.y + Math.min(spot.h * 0.6, 90)}px)` : undefined }}>
        {spot && <i key={spot.key} />}<svg viewBox="0 0 20 22"><path d="M2 1.5 18 9.2l-7 2.1-3.4 7.2Z" /></svg>
      </div>
      <section className="va-dock" aria-label="Saathi, the voice agent">
        {list.length > 0 && working && <ol className="va-did">{list.map((d) => <li key={d.id} data-state={d.state}><span aria-hidden="true">{d.state === "done" ? <Icon name="done" /> : d.state === "failed" ? <Icon name="close" /> : <b />}</span>{d.text}</li>)}</ol>}
        {fresh && mode !== "waking" && <div className="va-ideas"><p>Try saying</p>{(ideas[path] ?? ideas["/"]).map((x) => <button key={x} type="button" onClick={() => request({ typed: x })}>{x}</button>)}</div>}
        {mode === "asking" && <div className="va-ask"><p>{what}</p><button type="button" className="va-yes" onClick={() => answer(true)}>Yes, go ahead</button><button type="button" onClick={() => answer(false)}>No</button></div>}
        {mode === "folder" && <div className="va-ask"><p>Your browser wants one tap before I can see your videos.</p><button type="button" className="va-yes" onClick={showFolder}>{opensFolders() ? "Show my videos folder" : "Choose my videos"}</button><button type="button" onClick={rest}>Not now</button></div>}
        {typing && <form className="va-type" onSubmit={(event) => { event.preventDefault(); const text = typed.trim(); if (text) { setTyped(""); request({ typed: text }); } }}><input value={typed} maxLength={500} autoFocus aria-label="Type to Saathi" placeholder="Type what you want" onChange={(event) => setTyped(event.target.value)} /><button type="submit" disabled={!typed.trim() || mode === "thinking"}>Send</button></form>}
        <div className="va-bar">
          <Sun size={52} mood={() => { const s = now.current; return { heard: s.mode === "hearing" ? voice.current : 0, said: s.sounds?.level() ?? 0, busy: ["waking", "thinking", "acting", "working"].includes(s.mode), asleep: s.mode === "off" }; }} />
          <div className="va-words">
            <p className="va-state" role="status">{shown[mode]}{heard && mode !== "off" && mode !== "asking" && <span>: “{heard}”</span>}</p>
            {mode === "hearing" ? <SiriWave level={() => voice.current} /> : <p className="va-line" lang={line && languages[language].html}>{line || (working ? "On it." : "Say what you want to make.")}</p>}
          </div>
          <div className="va-end">
            {working ? <button type="button" aria-label="Stop" title="Stop" onClick={stopAll}><Icon name="stop" /></button>
              : <button type="button" className="va-mic" aria-label={mode === "off" ? "Turn the microphone on" : "Turn the microphone off"} aria-pressed={mode !== "off"} title={mode === "off" ? "Turn the microphone on" : "Turn the microphone off"} onClick={() => mode === "off" ? wakeUp() : sleep()}><Icon name="mic" /></button>}
            <button type="button" aria-label={typing ? "Hide typing" : "Type instead"} title="Type instead" aria-pressed={typing} onClick={() => setTyping(!typing)}><Icon name="keys" /></button>
            <button type="button" aria-label="Close Saathi" title="Close" onClick={onClose}><Icon name="close" /></button>
          </div>
        </div>
      </section>
      <input ref={files} type="file" accept="video/*" multiple hidden aria-label="Your videos" onChange={(event) => { const all = [...event.target.files ?? []]; event.target.value = ""; got(all.length ? shelfOf(all) : null); }} />
    </div>
  );
}

/** Lines said before are kept in this browser, so "Opening the editor" is only paid for once. */
async function voiceOf(plan: { say: string; language: Language; signature: string }, sounds: ReturnType<typeof speaker>): Promise<AudioBuffer> {
  const name = `/voice-lines/${plan.language}/${encodeURIComponent(plan.say)}`, kept = "caches" in window ? await caches.open("saathi-lines").catch(() => null) : null;
  const known = await kept?.match(name);
  if (known) return sounds.wake().decodeAudioData(await known.arrayBuffer());
  const response = await fetch("/api/agent/say", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ say: plan.say, language: plan.language, signature: plan.signature }) });
  if (!response.ok) throw new Error("voice");
  const data = await response.arrayBuffer();
  if (kept && plan.say.length < 60) { await kept.put(name, new Response(data.slice(0))).catch(() => {}); const all = await kept.keys(); if (all.length > 60) await kept.delete(all[0]); }
  return sounds.wake().decodeAudioData(data);
}
