"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import * as e from "../../lib/editor.ts";
import type { Language } from "../../lib/types.ts";
import { previewOf, voices } from "../../lib/voices.ts";
import { loadPerson } from "../looks/person.ts";
import { styles } from "../looks/looks.ts";
import { shoot } from "../studio/film.ts";
import { Icon, type IconName } from "../studio/icons.tsx";
import { playFile, quiet, takeOver, useRecorder } from "../studio/record.ts";
import { explain } from "../studio/stream.ts";
import { Agent, ideasFor, type Desk } from "./agent.tsx";
import { ClipMenu, type Choice } from "./clipmenu.tsx";
import { SaveLink } from "./tick.tsx";
import { WhatNext } from "../finish.tsx";
import { showAround } from "../tour.tsx";
import { Tip, useTip } from "../ways.tsx";
import { Speak } from "../studio/speak.tsx";
import { Orb } from "../studio/orb.tsx";
import { CommandMenu, type Command, type CommandHandle } from "./command.tsx";
import { Badge, Crew, type CrewHandle, type Role } from "./crew.tsx";
import { filmOf, loadFonts, schedule, Stage, type Boxes, type Library } from "./engine.ts";
import { Captions, blankDraft, type Draft } from "./captions.tsx";
import { caption, clipFrom, direct, hear, narrate, nobody, partsToCopy, revoice, tighten, tryOut, useScript, versions, write, type Ears, type Voice } from "./jobs.ts";
import { openMedia, type Media } from "./media.ts";
import { meter } from "./meter.ts";
import type { Mine } from "./own.tsx";
import { Act, Adjust, Grip, Looks, Section, Tabs } from "./panels.tsx";
import { clearWork, dropFile, readFile, readWork, saveFile, saveWork } from "./store.ts";
import { mediaType, startOf, Timeline } from "./timeline.tsx";
import { Direct, Lines, type How } from "./direct.tsx";
import { CharacterPanel, type Assignment } from "./character.tsx";
import { tongueName, VoicePanel } from "./voice.tsx";

type Tool = "media" | "text" | "voice" | "look";
const tools: [Tool, string][] = [["media", "Media"], ["text", "Captions"], ["voice", "Voice"], ["look", "Look"]];
const icons: Record<Tool, IconName> = { media: "film", text: "caption", voice: "mic", look: "look" };
/** On a small screen one panel opens at a time, from a row of buttons under the timeline. */
const dock: [Tool | "agent" | "adjust", string, IconName][] = [["agent", "Agent", "agent"], ["media", "Media", "film"], ["text", "Captions", "caption"], ["voice", "Voice", "mic"], ["look", "Look", "look"], ["adjust", "Adjust", "adjust"]];
const small = () => matchMedia("(max-width: 62rem)").matches;
const least = 4, most = 300;
type Panes = { left?: number; right?: number; time?: number };
const shortcuts: [string, string][] = [["Ctrl K", "Search every action"], ["Space or K", "Play or pause"], ["J, L", "Back a second, play"], ["Left, Right", "One frame. Hold Shift for a second"], ["Up, Down", "Previous or next cut"], ["Home, End", "Start or end"], ["S", "Split at the playhead"], ["Q, W", "Trim the start or end to the playhead"], ["Delete", "Delete what’s picked"], ["Ctrl D", "Duplicate"], ["N", "Snapping on or off"], ["Ctrl Z, Ctrl Y", "Undo, redo"], ["Ctrl and scroll", "Zoom the timeline"], ["Shift Z", "Fit everything"], ["?", "These shortcuts"]];
/** True when no clip has any sound that could be a voice. */
const isSilent = (p: e.Project, library: Library) => p.clips.every((c) => c.volume === 0 || !library.get(c.media)?.peaks.some((v) => v > 0.01));

export function Editor() {
  const [project, setProject] = useState<e.Project>(e.empty);
  const [media, setMedia] = useState<Media[]>([]);
  const [ears, setEarsNow] = useState<Ears>({ parts: {}, spoken: {} });
  const [picked, setPicked] = useState("");
  const [tool, setTool] = useState<Tool>("media");
  const [side, setSide] = useState<"agent" | "adjust">("agent"), [asked, setAsked] = useState<{ id: string; x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState(40);
  const [sheet, setSheet] = useState<(typeof dock)[number][0] | "">(""), [panes, setPanes] = useState<Panes>({}), [snaps, setSnaps] = useState(true), [guides, setGuides] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [boxes, setBoxes] = useState<Boxes>({});
  const [still, setStill] = useState(0);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [over, setOver] = useState(false);
  const [ready, setReady] = useState(false);
  const [steps, setSteps] = useState({ back: 0, on: 0 });
  const [say, setSay] = useState("");
  const [voice, setVoice] = useState<{ language: Language; speaker: "man" | "woman"; voice: string }>({ language: "te-IN", speaker: "woman", voice: voices["te-IN"].woman[0].id });
  // A lent voice stays in this page's memory. It is never saved with the project.
  const [own, setOwn] = useState(true), [mine, setMine] = useState<Mine | null>(null);
  const [draft, setDraft] = useState<Draft>(blankDraft);
  const [made, setMade] = useState<{ url: string; file: File; name: string }[] | null>(null), [making, setMaking] = useState("");
  const [part, setPart] = useState(-1);

  const latest = useRef(project), past = useRef<e.Project[]>([]), future = useRef<e.Project[]>([]), mark = useRef({ key: "", at: 0 });
  const library = useRef<Library>(new Map()).current, hears = useRef(ears), at = useRef(0), chosen = useRef("");
  const root = useRef<HTMLDivElement>(null), screen = useRef<HTMLCanvasElement>(null), scroller = useRef<HTMLDivElement>(null), clock = useRef<HTMLOutputElement>(null), bars = useRef<HTMLDivElement>(null), help = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null), dialog = useRef<HTMLDialogElement>(null), film = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null), painting = useRef(false), again = useRef(false), halted = useRef(false);
  const context = useRef<AudioContext | null>(null), ears_ = useRef<ReturnType<typeof meter> | null>(null), held = useRef<{ at: number; x: number } | null>(null), run = useRef<{ stop: () => void } | null>(null), control = useRef<AbortController | null>(null);
  const menu = useRef<CommandHandle>(null), asker = useRef<(wish: string) => void>(null), hands = useRef<CrewHandle>(null), framed = useRef(boxes);
  chosen.current = picked;
  framed.current = boxes;

  const show = useCallback((follow = false) => {
    root.current?.style.setProperty("--at", String(at.current));
    if (clock.current) clock.current.textContent = e.timecode(at.current);
    const box = scroller.current;
    if (!follow || !box) return;
    const x = at.current * Number(root.current!.dataset.zoom), wide = box.clientWidth - startOf(box);
    if (x < box.scrollLeft || x > box.scrollLeft + wide - 40) box.scrollLeft = Math.max(0, x - 80);
  }, []);
  const level = (sides: number[]) => { bars.current?.style.setProperty("--l", sides[0].toFixed(3)); bars.current?.style.setProperty("--r", sides[1].toFixed(3)); };

  /** Draws the frame under the playhead. Asked again while it draws, it draws once more at the end. */
  const paint = useCallback(async () => {
    if (halted.current || !screen.current) return;
    if (painting.current) { again.current = true; return; }
    painting.current = true;
    try {
      let found: Boxes = {};
      do {
        again.current = false;
        const p = latest.current, [w, h] = e.sizes[p.shape], scale = 720 / Math.min(w, h), c = screen.current;
        if (c.width !== Math.round(w * scale) || c.height !== Math.round(h * scale)) { c.width = Math.round(w * scale); c.height = Math.round(h * scale); }
        found = await (stage.current ??= new Stage(library)).draw(c, p, at.current, chosen.current);
      } while (again.current && !halted.current && screen.current);
      if (!run.current) setBoxes(found);
    } catch (error) { console.error(error); } finally { painting.current = false; }
  }, [library]);

  /** Where to stop, when only one line is being heard. */
  const stopAt = useRef<{ from: number; to: number } | null>(null);
  const pause = useCallback(() => {
    stopAt.current = null;
    if (!run.current) return;
    run.current.stop();
    run.current = null;
    setPlaying(false);
    level([0, 0]);
    setStill(at.current);
    show();
    paint();
  }, [paint, show]);
  const seek = useCallback((to: number) => { pause(); at.current = Math.max(0, to); setStill(at.current); show(true); paint(); }, [pause, paint, show]);

  const play = useCallback(async (from = at.current) => {
    const end = e.duration(latest.current);
    if (!end || halted.current) return;
    quiet();
    const sound = context.current ??= new AudioContext();
    await sound.resume();
    await loadFonts(latest.current);
    run.current?.stop();
    if (from >= end - 0.05) from = 0;
    const begin = sound.currentTime + 0.08, loud = ears_.current ??= meter(sound), nodes = schedule(sound, latest.current, library, from, begin, loud.input);
    let frame = 0;
    const tick = () => {
      const now = from + Math.max(0, sound.currentTime - begin);
      const only = stopAt.current;
      if (only && now >= only.to) { pause(); at.current = only.from; setStill(only.from); show(true); paint(); return; }
      if (now >= end) { at.current = end; pause(); return; }
      at.current = now;
      show(true);
      level(loud.read());
      paint();
      frame = requestAnimationFrame(tick);
    };
    const mine = { stop: () => { cancelAnimationFrame(frame); for (const n of nodes) { try { n.stop(); } catch { /* It had already ended. */ } n.disconnect(); } } };
    run.current = mine;
    setPlaying(true);
    takeOver(() => { if (run.current === mine) pause(); });
    frame = requestAnimationFrame(tick);
  }, [library, paint, pause, show]);

  const put = useCallback((next: e.Project) => { latest.current = next; setProject(next); setSteps({ back: past.current.length, on: future.current.length }); }, []);
  /** Every change goes through here. Changes with the same key, such as one drag, undo together. */
  const commit = useCallback((next: e.Project, key = "") => {
    if (next === latest.current) return;
    setProblem("");
    const now = performance.now(), same = key && mark.current.key === key && (key.startsWith("drag") || now - mark.current.at < 900);
    if (!same) { past.current.push(latest.current); if (past.current.length > 100) past.current.shift(); }
    mark.current = { key, at: now };
    future.current = [];
    put(next);
  }, [put]);
  const travel = useCallback((from: typeof past, to: typeof past) => {
    const next = from.current.pop();
    if (!next) return;
    to.current.push(latest.current);
    mark.current.key = "";
    put(next);
  }, [put]);

  const addMedia = useCallback((list: Media[]) => {
    for (const m of list) { library.set(m.id, m); saveFile(m).catch(() => {}); }
    setMedia([...library.values()]);
  }, [library]);
  const setEars = useCallback((next: Ears) => { hears.current = next; setEarsNow(next); }, []);
  const pick = useCallback((id: string) => { setPicked(id); chosen.current = id; if (id) setSide("adjust"); paint(); }, [paint]);

  const fitZoom = useCallback(() => { const box = scroller.current; held.current = null; setZoom(Math.min(160, Math.max(least, ((box?.clientWidth ?? 800) - (box ? startOf(box) : 0) - 40) / Math.max(4, e.duration(latest.current))))); if (box) box.scrollLeft = 0; }, []);
  /** Zooms around a point in the timeline, or around the playhead, so what's being looked at stays put. */
  const zoomTo = useCallback((next: (z: number) => number, x?: number) => {
    const box = scroller.current, now = Number(root.current!.dataset.zoom);
    if (box) {
      const edge = startOf(box), head = edge + at.current * now - box.scrollLeft, seen = head >= edge && head <= box.clientWidth;
      const px = x ?? (seen ? head : box.clientWidth / 2);
      held.current = { at: (box.scrollLeft + px - edge) / now, x: px };
    }
    setZoom(Math.min(most, Math.max(least, next(now))));
  }, []);
  useLayoutEffect(() => { const box = scroller.current, h = held.current; held.current = null; if (box && h) box.scrollLeft = startOf(box) + h.at * zoom - h.x; }, [zoom]);
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const wheel = (event: WheelEvent) => { if (!event.ctrlKey && !event.metaKey) return; event.preventDefault(); zoomTo((z) => z * Math.exp(-event.deltaY * 0.0022), event.clientX - box.getBoundingClientRect().left); };
    box.addEventListener("wheel", wheel, { passive: false });
    return () => box.removeEventListener("wheel", wheel);
  }, [zoomTo]);

  // Links that say "Try our sample" open it here, unless there's a project to keep.
  const [extra, saved] = useTip("export"), [quickly, setQuickly] = useState("");
  const trial = useRef(() => {});
  useEffect(() => {
    const read = () => {
      if (!ready || location.hash !== "#sample") return;
      history.replaceState(null, "", location.pathname);
      if (latest.current.clips.length || latest.current.texts.length || latest.current.sounds.length) setProblem("You already have a project here, so the sample wasn’t opened. To try it, open Media and start a new project.");
      else trial.current();
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, [ready]);

  // On a phone the timeline only appears with the first video, so it's measured then.
  const begun = project.clips.length > 0;
  useEffect(() => { if (!ready || !begun || !small()) return; const id = requestAnimationFrame(fitZoom); return () => cancelAnimationFrame(id); }, [ready, begun, fitZoom]);

  // With the first video in, there's something to show someone round.
  useEffect(() => { if (!ready || !begun) return; const id = setTimeout(() => showAround(false), 900); return () => clearTimeout(id); }, [ready, begun]);

  // The sizes of the panels are kept in this browser.
  useEffect(() => { try { setPanes(JSON.parse(localStorage.getItem("prabhav-editor-panes") ?? "{}")); } catch { /* They stay as they were made. */ } }, []);
  const resize = (side: keyof Panes) => (size: number | undefined) => setPanes((p) => { const next = { ...p, [side]: size }; try { localStorage.setItem("prabhav-editor-panes", JSON.stringify(next)); } catch { /* Private windows may refuse. */ } return next; });

  // A deleted file leaves this browser's storage at once. Undo puts it back from memory.
  const binned = useRef<string[]>([]);
  useEffect(() => {
    const now = project.bin ?? [], was = binned.current;
    binned.current = now;
    for (const id of now) if (!was.includes(id)) dropFile(id).catch(() => {});
    for (const id of was) { const m = library.get(id); if (m && !now.includes(id)) saveFile(m).catch(() => {}); }
  }, [project.bin, library]);

  // What was being worked on comes back when the page opens.
  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const kept = await readWork();
        if (kept) {
          for (const { id, name } of kept.media) {
            const file = await readFile(id);
            if (file) library.set(id, await openMedia(file, name, id));
          }
          if (gone) return;
          const has = (x: { media: string }) => library.has(x.media);
          setMedia([...library.values()]);
          setEars({ parts: kept.heard, spoken: kept.spoken, names: kept.names });
          for (const id of kept.project.bin ?? []) dropFile(id).catch(() => {});
          put({ ...kept.project, bin: undefined, clips: kept.project.clips.filter(has), layers: kept.project.layers.filter(has), sounds: kept.project.sounds.filter(has) });
        }
      } catch (error) { console.warn("The last project couldn't be opened", error); }
      if (!gone) { setReady(true); requestAnimationFrame(() => { if (latest.current.clips.length) fitZoom(); }); }
    })();
    return () => { gone = true; };
  }, [fitZoom, library, put, setEars]);
  useEffect(() => {
    if (!ready) return;
    const bin = new Set(project.bin), here = <T,>(all: Record<string, T>) => Object.fromEntries(Object.entries(all).filter(([id]) => !bin.has(id)));
    const timer = setTimeout(() => saveWork({ project, heard: here(ears.parts), spoken: here(ears.spoken), names: ears.names, media: media.filter((m) => !bin.has(m.id)).map(({ id, name }) => ({ id, name })) }).catch(() => {}), 500);
    return () => clearTimeout(timer);
  }, [project, ears, media, ready]);

  useEffect(() => {
    stage.current?.keep(project);
    if (styles[project.look].behind) loadPerson();
    const end = e.duration(project);
    if (at.current > end) { at.current = end; setStill(end); }
    show();
    if (run.current) play(at.current);
    else loadFonts(project).then(paint, paint);
    if (picked && !e.find(project, picked)) setPicked("");
  }, [project, media, paint, play, show, picked]);
  useEffect(() => () => { run.current?.stop(); run.current = null; control.current?.abort(); stage.current?.close(); stage.current = null; context.current?.close(); context.current = null; ears_.current = null; }, []);
  useEffect(() => () => { for (const m of made ?? []) URL.revokeObjectURL(m.url); }, [made]);

  /** Runs one slow job. The timeline waits, so nothing is changed under it. */
  const work = useCallback(async (label: string, job: (signal: AbortSignal) => Promise<void>) => {
    if (control.current) return;
    pause();
    setProblem("");
    const mine = new AbortController();
    control.current = mine;
    setBusy(label);
    try { await job(mine.signal); } catch (error) { if (!mine.signal.aborted) { console.error(error); setProblem(explain(error)); } }
    finally { control.current = null; setBusy(""); }
  }, [pause]);
  const listened = async (signal: AbortSignal) => { const next = await hear(latest.current, library, hears.current, signal); setEars(next); signal.throwIfAborted(); return next; };

  const add = useCallback(async (files: { file: Blob; name: string }[]) => {
    if (!files.length || !ready) return;
    await work("Opening your files", async () => {
      const wrong: string[] = [], first = !latest.current.clips.length;
      let next = latest.current, last = "";
      const opened: Media[] = [];
      // Three at a time: quicker than one by one, without filling a phone's memory. They land in the order they were chosen.
      const doors: Promise<Media>[] = [];
      const open = (n: number) => { if (n < files.length) { doors[n] = openMedia(files[n].file, files[n].name); doors[n].catch(() => {}); } };
      for (let n = 0; n < 3; n++) open(n);
      for (const [n] of files.entries()) {
        try {
          const m = await doors[n].finally(() => open(n + 3));
          opened.push(m);
          if (m.kind === "sound") { const s: e.Sound = { id: e.newId("s"), media: m.id, role: "music", start: 0, from: 0, to: e.round(m.seconds), volume: 0.5, speed: 1, ai: false, before: 0, after: 0 }; next = { ...next, sounds: [...next.sounds, s] }; }
          else { if (!next.clips.length) next = { ...next, shape: m.width > m.height * 1.15 ? "wide" : m.height > m.width * 1.15 ? "tall" : "square" }; const c = e.newClip(m.id, m.seconds, m.kind === "image"); next = e.insert(next, c); last = c.id; }
        } catch (error) { wrong.push(explain(error)); }
      }
      addMedia(opened);
      if (next.name === "Untitled" && opened[0]) next = { ...next, name: opened[0].name.replace(/\.\w+$/, "") };
      commit(next);
      if (first && last) {
        requestAnimationFrame(fitZoom);
        // The next step is nearly always the words, and a silent video needs a script for them.
        setTool("text");
        setDraft((d) => ({ ...d, way: isSilent(next, library) ? "script" : "voice" }));
      }
      if (wrong.length) throw new Error(wrong.join(" "));
    });
  }, [addMedia, commit, fitZoom, library, ready, work]);
  const fromList = (list: FileList | null) => add([...list ?? []].map((file) => ({ file, name: file.name })));
  const trySample = async () => {
    try {
      const r = await fetch("/samples/talk.mp4");
      if (!r.ok) throw new Error("The sample didn't load. Check your connection and try again.");
      await add([{ file: new Blob([await r.arrayBuffer()], { type: "video/mp4" }), name: "Tea stall, AI voice.mp4" }]);
    } catch (error) { setProblem(explain(error)); }
  };

  trial.current = trySample;

  const split = useCallback(() => { 
    // What's picked is split when the playhead is on it. Otherwise it's the clip under the playhead.
    const p = latest.current, hit = e.find(p, chosen.current), on = hit && at.current > hit.start && at.current < hit.start + hit.length;
    const next = e.split(p, at.current, on ? chosen.current : undefined);
    if (next === p) setProblem("Move the playhead away from the edge of the clip, then split it."); else commit(next);
   }, [commit]);
  /** Moves an edge of what's picked, or of the clip under the playhead, to the playhead. */
  const trimHere = useCallback((side: "start" | "end") => {
    const p = latest.current, now = at.current, inside = (hit: ReturnType<typeof e.find>) => hit && now > hit.start + 0.001 && now < hit.start + hit.length - 0.001 ? hit : null;
    const hit = inside(e.find(p, chosen.current)) ?? (p.clips.length ? inside(e.find(p, p.clips[e.clipAt(p, now)].id)) : null);
    if (!hit) { setProblem("Move the playhead inside a clip, then trim it."); return; }
    commit(e.trim(p, hit.item.id, side, now, hit.kind === "text" ? Infinity : library.get(hit.item.media)?.seconds || Infinity));
    if (side === "start" && hit.kind === "clip") seek(hit.start);
  }, [commit, library, seek]);
  const again_ = useCallback(() => { const { project: next, id } = e.duplicate(latest.current, chosen.current); if (next === latest.current) return; commit(next); setPicked(id); chosen.current = id; }, [commit]);
  const toCut = useCallback((way: 1 | -1) => { const cuts = e.cutsOf(latest.current), now = at.current; seek((way > 0 ? cuts.find((c) => c > now + 0.01) : cuts.findLast((c) => c < now - 0.01)) ?? now); }, [seek]);
  const remove = useCallback((id = chosen.current) => { if (!id) return; commit(e.remove(latest.current, id)); setPicked(""); }, [commit]);

  /** The last imported file that was deleted. Its note stays until something else changes. */
  const [thrown, setThrown] = useState<{ name: string; used: boolean; left: e.Project } | null>(null), putBack = useRef<HTMLButtonElement>(null);
  const throwOut = useCallback((m: Media) => {
    const p = latest.current, left = e.removeMedia(p, m.id);
    commit(left);
    setPicked(""); chosen.current = "";
    setThrown({ name: m.name, used: [...p.clips, ...p.layers, ...p.sounds].some((x) => x.media === m.id), left });
    requestAnimationFrame(() => putBack.current?.focus());
  }, [commit]);

  useEffect(() => {
    const keys = (event: globalThis.KeyboardEvent) => {
      const el = event.target as HTMLElement, typing = el.matches("input:not([type=range],[type=radio],[type=checkbox]), textarea, select, [contenteditable]");
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && !event.altKey && !dialog.current?.open && !help.current?.open) { event.preventDefault(); if (!menu.current?.isOpen()) menu.current?.open(); return; }
      if (typing || menu.current?.isOpen() || dialog.current?.open || help.current?.open || control.current || event.altKey) return;
      const main = event.ctrlKey || event.metaKey, key = event.key.toLowerCase();
      if (main && key === "z") { event.preventDefault(); if (event.shiftKey) travel(future, past); else travel(past, future); return; }
      if (main && key === "y") { event.preventDefault(); travel(future, past); return; }
      if (main && key === "d" && chosen.current) { event.preventDefault(); again_(); return; }
      if (main) return;
      const free = el === document.body || !el.closest("[role=tab], [role=slider], [role=separator], [role=listbox], [aria-haspopup], input, .ed-item");
      if (key === " " && !el.closest("button, a, label, summary, [role=tab]")) { event.preventDefault(); if (run.current) pause(); else play(); }
      else if (key === "k") { if (run.current) pause(); else play(); }
      else if (key === "l") { if (!run.current) play(); }
      else if (key === "j") seek(at.current - 1);
      else if (key === "s") split();
      else if (key === "q") trimHere("start");
      else if (key === "w") trimHere("end");
      else if (key === "n") setSnaps((on) => !on);
      else if (key === "z" && event.shiftKey) fitZoom();
      else if (key === "?") help.current?.showModal();
      else if ((key === "arrowup" || key === "arrowdown") && free && !el.closest(".ed-body")) { event.preventDefault(); toCut(key === "arrowdown" ? 1 : -1); }
      else if ((key === "home" || key === "end") && free && !el.closest(".ed-body")) { event.preventDefault(); seek(key === "home" ? 0 : e.duration(latest.current)); }
      else if (key === "delete" || key === "backspace") remove();
      else if (key === "escape") { setPicked(""); chosen.current = ""; paint(); }
      else if ((key === "arrowleft" || key === "arrowright") && free) seek(Math.min(e.duration(latest.current), at.current + (key === "arrowleft" ? -1 : 1) * (event.shiftKey ? 1 : 1 / 30)));
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, [again_, fitZoom, paint, pause, play, remove, seek, split, toCut, travel, trimHere]);

  function addText(role: "title" | "caption") {
    const start = Math.min(at.current, Math.max(0, e.duration(project) - 1)), id = e.newId("t");
    commit({ ...project, texts: [...project.texts, { id, role, text: role === "title" ? "Your title" : "Your caption", language: "en-IN", start: e.round(start), length: 3, words: [], place: e.still, keys: [] }] });
    pick(id);
    seek(start + 0.8);
  }
  /** Puts a file on the timeline again: in the main track, or on top of it. */
  function addAgain(m: Media, top: boolean, when = at.current, order = project.clips.length) {
    const start = e.round(when);
    if (m.kind === "sound") {
      const id = e.newId("s");
      commit({ ...project, sounds: [...project.sounds, { id, media: m.id, role: "music", start, from: 0, to: e.round(m.seconds), volume: 0.5, speed: 1, ai: false, before: 0, after: 0 }] });
      pick(id);
      return;
    }
    const clip = { ...e.newClip(m.id, m.seconds, m.kind === "image"), id: e.newId(top ? "l" : "c") };
    if (top) commit({ ...project, layers: [...project.layers, { ...clip, volume: 0, start, place: { ...e.still, x: 0.22, y: -0.28 } }] });
    else commit(e.insert(project, clip, order));
    pick(clip.id);
  }
  /** A card let go over the timeline. Above the video it goes on top, and anywhere else between the clips. */
  function dropMedia(id: string, when: number, kind: string) {
    const m = library.get(id), begins = e.starts(project.clips);
    if (m) addAgain(m, ["title", "caption", "layer"].includes(kind) && project.clips.length > 0, when, project.clips.filter((c, i) => begins[i] + e.lengthOf(c) / 2 < when).length);
  }

  const recorder = useRecorder({
    hz: 24000, limit: 120, natural: true,
    onDone: (wav) => { openMedia(wav, "Your recording").then((m) => { addMedia([m]); commit({ ...latest.current, sounds: [...latest.current.sounds, { id: e.newId("s"), media: m.id, role: "voice", start: e.round(at.current), from: 0, to: e.round(m.seconds), volume: 1, speed: 1, ai: false, before: 0, after: 0 }] }); }, (error) => setProblem(explain(error))); },
  });

  async function finish(list: e.Tongue[] = []) {
    if (control.current || !e.duration(project)) return;
    if (list.some(t => !e.versionFits(project, t))) { setProblem("The cut changed. Make the affected languages again before exporting."); return; }
    pause();
    const mine = new AbortController();
    control.current = mine;
    halted.current = true;
    setMade(null); setPart(0); setProblem(""); saved();
    dialog.current?.showModal();
    try {
      while (painting.current) await new Promise((r) => setTimeout(r, 20));
      const files: File[] = [], title = project.name.replace(/[\\/:*?"<>|]/g, "").trim() || "Video", many = Math.max(1, list.length);
      for (let i = 0; i < many; i++) {
        setMaking(list[i] ? `${tongueName(list[i])}, ${i + 1} of ${many}` : "");
        const video = await filmOf(list[i] ? e.showVersion(project, list[i]) : project, library), c = film.current!;
        c.width = video.width; c.height = video.height;
        const { blob, kind } = await shoot(video, c, (n) => setPart((i + n) / many), mine.signal);
        files.push(new File([blob], `${title}${list[i] ? ` ${tongueName(list[i])}` : ""}.${kind}`, { type: blob.type }));
      }
      setMade(files.map((file, i) => ({ url: URL.createObjectURL(file), file, name: list[i] ? tongueName(list[i]) : "" })));
    } catch (error) {
      if (!mine.signal.aborted) { console.error(error); setProblem(explain(error)); }
      dialog.current?.close();
    } finally { control.current = null; halted.current = false; setPart(-1); paint(); }
  }
  async function startOver() {
    if (!confirm("Remove everything from this project? Your original files stay on your device.")) return;
    pause();
    for (const m of library.values()) m.close();
    library.clear(); stage.current?.close(); past.current = []; future.current = []; at.current = 0;
    setMedia([]); setEars({ parts: {}, spoken: {} }); setPicked(""); put(e.empty()); setStill(0);
    await clearWork().catch(() => {});
  }

  // Moving things on the picture itself.
  const grab = useRef<{ id: string; base: e.Project; from: e.Place; x: number; y: number; far: number; key: string } | null>(null);
  const [w, h] = e.sizes[project.shape], ratio = w / h;
  const spot = (event: PointerEvent) => { const r = screen.current!.getBoundingClientRect(); return { x: ((event.clientX - r.left) / r.width) * w, y: ((event.clientY - r.top) / r.height) * h }; };
  function take(event: PointerEvent, corner = false) {
    if (event.button || busy) return;
    pause();
    const { x, y } = spot(event);
    const under = [...project.texts, ...project.layers].map((t) => t.id).reverse().find((id) => { const b = boxes[id]; return b && x > b.x - 20 && x < b.x + b.width + 20 && y > b.y - 20 && y < b.y + b.height + 20; });
    const id = corner ? picked : under ?? project.clips[e.clipAt(project, at.current)]?.id;
    const hit = id ? e.find(project, id) : null;
    if (!hit || hit.kind === "sound") { pick(""); return; }
    const already = picked === hit.item.id;
    if (!already) pick(hit.item.id);
    if (event.pointerType !== "mouse" && !already) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const b = boxes[hit.item.id], cx = b ? b.x + b.width / 2 : w / 2, cy = b ? b.y + b.height / 2 : h / 2;
    grab.current = { id: hit.item.id, base: project, from: e.placeAt(hit.item, at.current - hit.start), x, y, far: corner ? Math.max(20, Math.hypot(x - cx, y - cy)) : 0, key: `drag-stage${event.timeStamp}` };
  }
  function pull(event: PointerEvent) {
    const g = grab.current;
    if (!g) return;
    const { x, y } = spot(event);
    if (g.far) { const b = boxes[g.id]; if (b) commit(e.place(g.base, g.id, { scale: g.from.scale * (Math.hypot(x - b.x - b.width / 2, y - b.y - b.height / 2) / g.far) }, at.current), g.key); return; }
    if (Math.hypot(x - g.x, y - g.y) < 8 && latest.current === g.base) return;
    const near = (n: number) => Math.abs(n) < 0.012 ? 0 : n;
    commit(e.place(g.base, g.id, { x: near(g.from.x + (x - g.x) / w), y: near(g.from.y + (y - g.y) / h) }, at.current), g.key);
  }
  const drop = () => { grab.current = null; };

  const lent = useRef<Mine | undefined>(undefined);
  lent.current = own && mine?.sure ? mine : undefined;
  const voiceOf = useRef<(s: e.Sound) => Voice | null>(() => null);
  const desk = useMemo<Desk>(() => ({ project: () => latest.current, library, ears: () => hears.current, setEars, own: () => lent.current, voiceOf: (s) => voiceOf.current(s), now: () => at.current, picked: () => chosen.current, crew: () => hands.current, commit, addMedia }), [addMedia, commit, library, setEars]);
  const box = !playing && picked ? boxes[picked] : undefined, blank = ready && !project.clips.length && !project.sounds.length && !project.texts.length && !project.layers.length;
  const thumb = media.find((m) => m.id === project.clips[0]?.media)?.still ?? "", isBusy = busy !== "";
  const canShare = Boolean(made && typeof navigator !== "undefined" && navigator.canShare?.({ files: made.map((m) => m.file) }));
  // Until its owner says it sounds right, a lent voice isn't used on anything.
  const speaking: Voice & { voice: string } = own && mine?.sure ? { ...voice, speaker: mine.speaker, own: mine } : voice;
  const silent = isSilent(project, library);
  /** The same performer in another language, or that language's first one. */
  const inTongue = (language: Language): Voice => ({ ...speaking, language, voice: voices[language][speaking.speaker].find((v) => v.id === speaking.voice)?.id });
  const makeVersions = (list: Language[]) => work("Recording the new voice", async (signal) => {
    const base = latest.current, heard = silent ? null : await listened(signal), scripted = draft.script.trim();
    const spoken = heard && base.clips.some((c) => Object.keys(heard.parts).some((k) => k.startsWith(`${c.media}#`) && heard.parts[k].length));
    const make = async (language: Language) => {
      const as = inTongue(language);
      return spoken || !scripted ? revoice(base, heard!, as, signal) : useScript(base, draft.script, language, as, signal);
    };
    if (!spoken && !scripted) throw new Error(nobody);
    const step = (done: number) => { if (list.length > 1 && done < list.length) setBusy(`Recording the new voice, ${done} of ${list.length} done`); };
    const result = await versions(base, make, list, step);
    signal.throwIfAborted();
    addMedia(result.media);
    commit(result.project);
    // What can be done with a new voice comes into view.
    setTimeout(() => root.current?.querySelector(".ed-lines")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), 120);
    if (result.failed.length) throw new Error(`${result.failed.map((f) => tongueName(f.language)).join(" and ")} couldn't be made. ${explain(result.failed[0].why)}`);
  });
  /** The panel is drawn again with each take, so whoever uses the keyboard is put back where they were. */
  const focusOn = (what: string) => { if (document.activeElement === document.body) root.current?.querySelector<HTMLElement>(what)?.focus({ preventScroll: true }); };
  const hearLine = (id: string) => {
    const s = latest.current.sounds.find((x) => x.id === id);
    if (!s) return;
    seek(s.start);
    stopAt.current = { from: s.start, to: s.start + e.lengthOf(s) + 0.1 };
    play(s.start);
  };
  /** The voice a line was said in. None when it was a lent voice that isn't here now. */
  const performerOf = (s: e.Sound): Voice | null => {
    const by = s.by;
    if (by?.own) return lent.current ? { language: by.language, speaker: lent.current.speaker, own: lent.current } : null;
    return by ? { language: by.language, speaker: by.speaker, voice: by.voice } : { ...inTongue(e.scriptOf(s.said ?? "", voice.language)), own: undefined };
  };
  voiceOf.current = performerOf;
  const castLines = ({ person, ids, preview }: Assignment) => work(preview ? "Previewing the character" : "Recording character lines", async signal => {
    quiet();
    const base = latest.current;
    let next: e.Project = { ...base, characters: [...(base.characters ?? []).filter(c => c.id !== person.id), person] };
    const files: Media[] = [];
    let late = 0;
    for (const id of ids) {
      signal.throwIfAborted();
      const line = next.sounds.find(s => s.id === id);
      if (!line?.by?.voice || line.by.own) throw new Error("Select a stock voice first.");
      const language = line.by.language, cast = person.cast[language]!;
      const made = await direct(next, id, { character: person.id, delivery: cast.pace }, { language, voice: cast.voice, speaker: cast.speaker }, signal);
      signal.throwIfAborted();
      next = made.project;
      if (next.sounds.find(s => s.id === id)?.backup) throw new Error("The directed voice is unavailable. No character lines were changed.");
      files.push(...made.media);
      late = Math.max(late, made.late);
    }
    if (preview) {
      const url = URL.createObjectURL(files[0].file), audio = new Audio(url);
      const stop = () => { audio.pause(); URL.revokeObjectURL(url); };
      takeOver(stop);
      audio.onended = audio.onerror = stop;
      try { await audio.play(); } catch (error) { stop(); throw error; }
      return;
    }
    if (latest.current !== base) throw new Error("The project changed. Select the lines again.");
    addMedia(files);
    commit(next);
    if (late > 0.15) setProblem(`A take overlaps the next line by ${late.toFixed(1)} seconds. Try a faster pace.`);
  });
  const perform = async (id: string, how: How) => {
    let fine = false;
    await work("Performing the line", async (signal) => {
      const s = latest.current.sounds.find((x) => x.id === id), as = s && performerOf(s);
      if (!as) throw new Error("Lend your voice again to direct this line.");
      const made = await direct(latest.current, id, how, as, signal);
      signal.throwIfAborted();
      addMedia(made.media);
      commit(made.project);
      fine = true;
      if (made.late > 0.15) setTimeout(() => setProblem(`This take runs ${made.late.toFixed(1)} seconds into the next line. Choose Faster, or use fewer words.`));
    });
    // Hearing it is the point, so it plays by itself.
    if (fine) setTimeout(() => { hearLine(id); focusOn(".ed-direct > .button"); }, 80);
  };
  /** A slow job from a button, with the agent it belongs to seen doing it. */
  const byHand = (label: string, who: Role, job: (signal: AbortSignal, make: (next: e.Project) => Promise<void>) => Promise<void>) => work(label, async (signal) => {
    const seen = small() ? sheet : "";
    if (seen) setSheet("");
    hands.current?.begin(who, label);
    try { await job(signal, async (next) => { if (hands.current) await hands.current.change(next, () => commit(next)); else commit(next); }); }
    finally { hands.current?.leave(); }
  });
  const line = project.sounds.find((s) => s.id === picked && s.ai && s.said);
  const openLine = (s: e.Sound) => { pick(s.id); seek(s.start); if (small()) setSheet("adjust"); };
  const setSpeaker = (language: Language, speaker: "man" | "woman") => setVoice({ language, speaker, voice: voices[language][speaker][0].id });

  const projectNow = useCallback(() => latest.current, []), boxesNow = useCallback(() => framed.current, []);
  const pickedItem = picked ? e.find(project, picked) : null;
  /** Adjust opens on the clip under the playhead, so there is always something to change. */
  const toSide = (next: "agent" | "adjust") => { const p = latest.current; if (next === "adjust" && !(chosen.current && e.find(p, chosen.current)) && p.clips.length) pick(p.clips[e.clipAt(p, at.current)].id); else setSide(next); };
  const open = (id: (typeof dock)[number][0]) => { if (id === "agent" || id === "adjust") toSide(id); else setTool(id); setSheet(sheet === id ? "" : id); };
  const sheetTop = <div className="ed-sheet"><strong>{dock.find(([id]) => id === sheet)?.[1]}</strong><button type="button" className="ed-act" aria-label="Close" onClick={() => setSheet("")}><Icon name="close" /></button></div>;
  const sizes = Object.fromEntries(Object.entries(panes).filter(([, n]) => n).map(([side, n]) => [`--${side}`, `${n}px`]));

  const sample = async (language: Language, id: string) => {
    let on = true;
    const sound = new Audio(previewOf(language, id)), stop = () => { on = false; sound.pause(); };
    if (run.current) pause();
    takeOver(stop);
    sound.onended = stop;
    try { await playFile(sound, () => on); } catch (error) { if ((error as Error).name !== "AbortError") throw error; }
  };
  const saving = extra && project.clips.length > 0 && (project.look !== "plain" || project.texts.length + project.sounds.length > 0);
  const askCrew = (wish: string) => { setSide("agent"); asker.current?.(wish); };
  const show_ = (id: Tool) => { setTool(id); if (small()) setSheet(id); }, shapeTo = (shape: e.Shape) => commit({ ...latest.current, shape });
  /** What a right-click offers. */
  const choicesFor = (id: string): Choice[] => {
    const hit = id ? e.find(project, id) : undefined;
    if (!hit) return [
      { icon: "add", name: "Import files", run: () => picker.current?.click() },
      { icon: "undo", name: "Undo", keys: "Ctrl Z", off: !steps.back, run: () => travel(past, future) },
      { icon: "fit", name: "Fit everything", keys: "Shift Z", off: blank, run: fitZoom },
      { icon: "magnet", name: snaps ? "Turn snapping off" : "Turn snapping on", keys: "N", run: () => setSnaps((on) => !on) },
    ];
    const off = !(at.current > hit.start + 0.001 && at.current < hit.start + hit.length - 0.001), loud = hit.kind !== "text" && library.get(hit.item.media)?.peaks.length ? hit.item.volume : undefined;
    return [
      { icon: "split", name: "Split at the playhead", keys: "S", off, run: split },
      { icon: "trimstart", name: "Trim start to the playhead", keys: "Q", off, run: () => trimHere("start") },
      { icon: "trimend", name: "Trim end to the playhead", keys: "W", off, run: () => trimHere("end") },
      { icon: "copy", name: "Duplicate", keys: "Ctrl D", run: again_ },
      ...loud === undefined ? [] : [{ icon: "sound" as const, name: loud ? "Mute" : "Unmute", run: () => commit(e.change(latest.current, id, { volume: loud ? 0 : 1 })) }],
      { icon: "bin", name: "Delete", keys: "Del", bad: true, run: () => remove(id) },
    ];
  };
  const no = blank || isBusy, commands: Command[] = [
    { group: "Ask the crew", who: "caption", name: "Add captions", also: "subtitles words text", off: no, run: () => askCrew("Add captions in the language I speak") },
    { group: "Ask the crew", who: "cut", name: "Cut pauses and mistakes", also: "silence shorten remove", off: no, run: () => askCrew("Take out the pauses and mistakes") },
    { group: "Ask the crew", who: "voice", name: "New voice in Hindi", also: "dub translate speak", off: no, run: () => askCrew("Give it a Hindi voice") },
    { group: "Ask the crew", who: "look", name: "Make it a punchy reel", also: "style title", off: no, run: () => askCrew("Make it a punchy reel with a title") },
    { group: "Edit", icon: "split", name: "Split here", also: "cut", keys: "S", off: no, run: split },
    { group: "Edit", icon: "trimstart", name: "Trim start to the playhead", also: "cut", keys: "Q", off: no, run: () => trimHere("start") },
    { group: "Edit", icon: "trimend", name: "Trim end to the playhead", also: "cut", keys: "W", off: no, run: () => trimHere("end") },
    { group: "Edit", icon: "copy", name: "Duplicate", also: "copy", keys: "Ctrl D", off: !picked || isBusy, run: again_ },
    { group: "Edit", icon: "bin", name: "Delete", also: "remove", keys: "Del", off: !picked || isBusy, run: () => remove() },
    { group: "Edit", icon: "undo", name: "Undo", keys: "Ctrl Z", off: !steps.back || isBusy, run: () => travel(past, future) },
    { group: "Edit", icon: "redo", name: "Redo", keys: "Ctrl Y", off: !steps.on || isBusy, run: () => travel(future, past) },
    { group: "Add", icon: "add", name: "Import files", also: "upload video photo sound music open", off: isBusy, run: () => picker.current?.click() },
    { group: "Add", icon: "caption", name: "Captions and titles", also: "text subtitles script", off: isBusy, run: () => show_("text") },
    { group: "Add", icon: "mic", name: "Voices", also: "speak dub narration", off: isBusy, run: () => show_("voice") },
    { group: "Add", icon: "look", name: "Looks", also: "style poster signal kolam", off: isBusy, run: () => show_("look") },
    { group: "Video", icon: "film", name: "Tall, for Reels", also: "shape size vertical 9:16 shorts instagram", off: no || project.shape === "tall", run: () => shapeTo("tall") },
    { group: "Video", icon: "film", name: "Square", also: "shape size 1:1", off: no || project.shape === "square", run: () => shapeTo("square") },
    { group: "Video", icon: "film", name: "Wide, for YouTube", also: "shape size horizontal 16:9 landscape", off: no || project.shape === "wide", run: () => shapeTo("wide") },
    { group: "Video", icon: "open", name: "Export", also: "download save finish mp4", off: isBusy || !e.duration(project), run: () => finish() },
    { group: "View", icon: "fit", name: "Fit everything", also: "zoom timeline", keys: "Shift Z", run: fitZoom },
    { group: "View", icon: "magnet", name: snaps ? "Turn snapping off" : "Turn snapping on", keys: "N", run: () => setSnaps((on) => !on) },
    { group: "View", icon: "guides", name: guides ? "Hide the safe area" : "Show the safe area", also: "guides", off: blank, run: () => setGuides((on) => !on) },
    { group: "View", icon: "keys", name: "Keyboard shortcuts", also: "help", keys: "?", run: () => help.current?.showModal() },
  ];
  return (
    <div className="ed" ref={root} style={sizes} data-blank={blank || !ready || undefined} data-zoom={zoom} data-over={over || undefined} data-sheet={sheet ? sheet === "agent" || sheet === "adjust" ? "right" : "left" : undefined}
      onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setOver(true); } }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setOver(false); }}
      onDrop={(event) => { event.preventDefault(); setOver(false); fromList(event.dataTransfer.files); }}>
      <h1 className="hidden">Video editor</h1>
      <input ref={picker} type="file" multiple accept="video/*,image/*,audio/*" hidden onChange={(event) => { fromList(event.target.files); event.target.value = ""; }} />

      <div className="ed-top">
        <input className="ed-name" aria-label="Project name" value={project.name} maxLength={80} disabled={isBusy} onChange={(event) => commit({ ...project, name: event.target.value }, "name")} />
        <div>
          <button type="button" className="ed-find" aria-keyshortcuts="Control+K" onClick={() => menu.current?.open()}><Icon name="search" />Search actions<kbd aria-hidden="true">Ctrl K</kbd></button>
          <Act icon="keys" label="Keyboard shortcuts" keys="?" onClick={() => help.current?.showModal()} />
          <button type="button" className="button ed-export-go" disabled={isBusy || !e.duration(project)} onClick={() => finish()}>Export</button>
          {saving && !isBusy && <div className="ed-tip"><Tip onDone={saved}>Happy with it? Export saves the video to your device.</Tip></div>}
        </div>
      </div>

      <section className="ed-panel ed-left" aria-label="Add and style" inert={isBusy}>
        {sheetTop}
        <Tabs label="Tools" tabs={tools} icons={icons} value={tool} onChange={setTool}>
          {tool === "media" && (
            <>
              <button type="button" className="button light ed-import" disabled={!ready} onClick={() => picker.current?.click()}><Icon name="add" />Import files</button>
              <p className="aside">Videos, photos and sound. They stay on this device.{media.length > 0 && <span className="ed-mouse"> Drag one to the timeline to use it.</span>}</p>
              <div role="status">{thrown?.left === project && <p className="ed-thrown"><span>Deleted {thrown.name}{thrown.used ? " and took it off the timeline" : ""}.</span><button type="button" ref={putBack} className="tool" onClick={() => travel(past, future)}>Undo</button></p>}</div>
              <ul className="ed-media">
                {media.filter((m) => !m.name.startsWith("AI voice: ") && !project.bin?.includes(m.id)).map((m) => (
                  <li key={m.id} draggable onDragStart={(event) => { event.dataTransfer.setData(mediaType, m.id); event.dataTransfer.effectAllowed = "copy"; }}>
                    <div className="ed-thumb">{m.thumbs[0] ? <img src={m.thumbs[Math.floor(m.thumbs.length / 3)]} alt="" draggable={false} /> : <span className="ed-noise"><Icon name="music" /></span>}{m.seconds > 0 && <span>{e.timecode(m.seconds).slice(3, 8)}</span>}</div>
                    <button type="button" className="ed-bin" aria-label={`Delete ${m.name}`} title="Delete" onClick={() => throwOut(m)}><Icon name="bin" /></button>
                    <p title={m.name}>{m.name}</p>
                    <div className="controls"><button type="button" className="tool" aria-label={`Add ${m.name} again`} onClick={() => addAgain(m, false)}>Add</button>{m.kind !== "sound" && <button type="button" className="tool" aria-label={`Put ${m.name} on top at the playhead`} onClick={() => addAgain(m, true)}>On top</button>}</div>
                  </li>
                ))}
              </ul>
              {ready && !media.length && blank && <button type="button" className="ed-first" disabled={isBusy} onClick={trySample}><img src="/samples/frame-kettle.jpg" width={540} height={960} alt="" /><span><strong>Try our sample</strong><small>A 13-second tea stall video, ready to edit</small></span></button>}
              {media.length > 0 && <button type="button" className="tool" onClick={startOver}>Start a new project</button>}
            </>
          )}
          {tool === "text" && (
            <Captions project={project} silent={silent} draft={draft} voice={speaking} thumb={thumb} onDraft={(next) => setDraft((d) => ({ ...d, ...next }))} onChange={commit} onAdd={addText}
              onVoice={(language, speaker, id) => id ? setVoice({ language, speaker, voice: id }) : setSpeaker(language, speaker)}
              onHear={() => byHand("Writing captions", "caption", async (signal, make) => {
                const heard = await listened(signal);
                try { await make(await caption(latest.current, heard, draft.tongue || undefined, signal)); }
                catch (error) { if (error instanceof Error && error.message === nobody) setDraft((d) => ({ ...d, way: "script" })); throw error; }
              })}
              onWrite={() => work("Writing a script", async (signal) => { const script = await write(latest.current, library, draft.idea.trim(), voice.language, draft.look, signal); signal.throwIfAborted(); setDraft((d) => ({ ...d, script })); })}
              onSample={sample} onSeek={seek} onUse={() => byHand(draft.aloud ? "Recording the voice" : "Adding captions", draft.aloud ? "voice" : "caption", async (signal, make) => { const made = await useScript(latest.current, draft.script, voice.language, draft.aloud ? speaking : null, signal); signal.throwIfAborted(); addMedia(made.media); await make(made.project); })} />
          )}
          {tool === "voice" && (
            <>
              <VoicePanel project={project} silent={silent} scripted={Boolean(draft.script.trim())} voice={voice} own={own} mine={mine} onOwn={setOwn} onMine={setMine}
                onVoice={(speaker, id) => id ? setVoice({ ...voice, speaker, voice: id }) : setSpeaker(voice.language, speaker)}
                onFind={async () => { let parts; await work("Finding where you talk", async (signal) => { parts = partsToCopy(latest.current, library, await listened(signal)); }); return parts; }}
                clipOf={(part) => clipFrom(part, library)} hear={(language) => tryOut(mine!, language, new AbortController().signal)}
                onMake={makeVersions} onShow={(tongue) => commit(e.showVersion(latest.current, tongue))} onExport={finish} onSample={(id) => sample(voice.language, id)}>
              <Lines project={project} picked={picked} onOpen={openLine} />
              <div className="ed-rows">
                <button type="button" className="ed-mine" data-live={recorder.recording || undefined} onClick={() => { if (recorder.recording) recorder.stop(); else recorder.start(); }}><Icon name={recorder.recording ? "stop" : "mic"} solid={recorder.recording} />{recorder.recording ? `Finish, ${recorder.seconds}s` : "Record yourself"}{recorder.recording && <Orb loud={recorder.loud} note={false} />}</button>
                <button type="button" disabled={!project.clips.length} onClick={() => byHand("Finding the pauses", "cut", async (signal, make) => { const heard = await listened(signal); await make(tighten(latest.current, heard)); })}><Icon name="split" />Cut long pauses</button>
              </div>
              {recorder.error && <p className="problem" role="alert">{recorder.error}</p>}
              <Section name="Add a spoken line" later>
              <label className="field"><span>What should it say?</span><textarea rows={2} maxLength={300} value={say} onChange={(event) => setSay(event.target.value)} placeholder="Type it in the language it&rsquo;s spoken in" /></label>
              <button type="button" className="button light" disabled={!say.trim()} onClick={() => byHand("Recording the voice", "voice", async (signal, make) => { const made = await narrate(latest.current, say.trim(), at.current, inTongue(e.scriptOf(say, voice.language)), "warm", signal); signal.throwIfAborted(); addMedia(made.media); await make(made.project); setSay(""); })}>Add it at the playhead</button>
              </Section>
              </VoicePanel>
            </>
          )}
          {tool === "look" && <Looks project={project} thumb={thumb} next={media.find((m) => m.id === project.clips.find((c) => c.media !== project.clips[0].media)?.media)?.still ?? ""} onChange={commit} />}
        </Tabs>
      </section>

      <section className="ed-panel ed-stage" aria-label="Preview">
        <div className="ed-screen">
          <div className="ed-canvas" style={{ ["--ratio" as string]: ratio, aspectRatio: `${w} / ${h}` }} hidden={blank || !ready}>
            <canvas ref={screen} role="img" aria-label={`Your video at ${still.toFixed(1)} seconds`} />
            <div className="ed-touch" onPointerDown={(event) => take(event)} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop}>
              {box && (
                <div className="ed-box" style={{ left: `${(box.x / w) * 100}%`, top: `${(box.y / h) * 100}%`, width: `${(box.width / w) * 100}%`, height: `${(box.height / h) * 100}%`, rotate: `${box.turn}deg` }}>
                  <i onPointerDown={(event) => { event.stopPropagation(); take(event, true); }} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop} />
                </div>
              )}
            </div>
            {guides && <div className="ed-guides" data-shape={project.shape} aria-hidden="true" />}
          </div>
          {!ready && <p role="status" className="ed-wait">Opening your project<span className="working" aria-hidden="true" /></p>}
          {blank && (
            <div className="ed-blank">
              <div className="ed-fan" aria-hidden="true">{["kettle", "street", "night"].map((name) => <img key={name} src={`/samples/frame-${name}.jpg`} width={540} height={960} alt="" />)}</div>
              <p className="ed-big"><span className="ed-drop">Drop your video here</span><span className="ed-tap">Add your video</span></p>
              <p className="aside">Cut it, caption it and give it a new voice. Or just tell the agent what you want.</p>
              <div className="controls"><button type="button" className="button" disabled={isBusy} onClick={() => picker.current?.click()}><Icon name="add" />Choose files</button><button type="button" className="button light" disabled={isBusy} data-sample onClick={trySample}>Try our sample</button></div>
            </div>
          )}
        </div>
        <div className="ed-play">
          <p className="ed-clock"><output ref={clock} aria-label="Playhead" aria-live="off">00:00:00:00</output><span aria-label={`Length ${e.duration(project).toFixed(1)} seconds`}>{e.timecode(e.duration(project))}</span></p>
          <div className="ed-moves">
            <Act icon="start" label="Previous cut" keys="Up" disabled={blank} onClick={() => toCut(-1)} />
            <Act icon="before" label="Back one frame" keys="Left" disabled={blank} onClick={() => seek(at.current - 1 / 30)} />
            <button type="button" className="ed-go" aria-label={playing ? "Pause" : "Play"} data-tip={playing ? "Pause" : "Play"} data-keys="Space" disabled={blank || !ready} onClick={() => { if (playing) pause(); else play(); }}><Icon name={playing ? "pause" : "play"} solid={!playing} /></button>
            <Act icon="after" label="Forward one frame" keys="Right" disabled={blank} onClick={() => seek(Math.min(e.duration(project), at.current + 1 / 30))} />
            <Act icon="end" label="Next cut" keys="Down" disabled={blank} onClick={() => toCut(1)} />
          </div>
          <div className="ed-views">
            <Act icon="guides" label="Safe area" aria-pressed={guides} disabled={blank} onClick={() => setGuides((on) => !on)} />
            <Act icon="whole" label="Full screen" className="ed-act ed-whole" disabled={blank} onClick={() => { if (document.fullscreenElement) document.exitFullscreen(); else root.current?.querySelector(".ed-stage")?.requestFullscreen?.().catch(() => {}); }} />
          </div>
        </div>
      </section>

      <section className="ed-panel ed-right" aria-label="Agent and adjustments">
        {sheetTop}
        <Tabs label="Editing" tabs={[["agent", "Agent"], ["adjust", "Adjust"]]} value={side} onChange={toSide}>
          <div hidden={side !== "agent"} className="ed-fill"><Agent asker={asker} desk={desk} project={project} busy={isBusy} onStop={() => control.current?.abort()} run={async (job) => {
            // On a small screen the panel makes way for the timeline, so the work can be seen, then opens with the answer.
            const seen = small();
            setQuickly("");
            await work("Your crew is editing", (signal) => { if (seen) setSheet(""); return job(signal); });
            if (seen) (hands.current?.gone() ?? Promise.resolve()).then(() => setSheet((now) => now || "agent"));
          }} /></div>
          {side === "adjust" && <div inert={isBusy}><Adjust name={pickedItem && pickedItem.kind !== "text" ? library.get(pickedItem.item.media)?.name : undefined} project={project} picked={picked} at={still} room={(id) => { const hit = e.find(project, id); return hit && hit.kind !== "text" ? library.get(hit.item.media)?.seconds || Infinity : Infinity; }} onChange={commit} onSeek={seek} onRemove={() => remove()}>
            {line && <CharacterPanel key={`character-${line.id}${line.media}`} project={project} line={line} apply={castLines} />}
            {line && <Direct library={library} onStart={pause} key={`${line.id}${line.media}`} line={line} busy={busy === "Performing the line"} lost={Boolean(line.by?.own && !lent.current)} onPerform={(how) => perform(line.id, how)} onHear={() => hearLine(line.id)}
              onTake={(n) => { commit(e.putTake(latest.current, line.id, e.takesOf(line)[n])); setTimeout(() => { hearLine(line.id); focusOn(".ed-takes :checked"); }, 80); }} onLend={() => { setTool("voice"); setOwn(true); if (small()) setSheet("voice"); }} />}
          </Adjust></div>}
        </Tabs>
      </section>

      <section className="ed-panel ed-time" aria-label="Timeline">
        <div className="ed-tools">
          <Act icon="undo" label="Undo" keys="Ctrl Z" disabled={!steps.back || isBusy} onClick={() => travel(past, future)} />
          <Act icon="redo" label="Redo" keys="Ctrl Y" disabled={!steps.on || isBusy} onClick={() => travel(future, past)} />
          <i aria-hidden="true" />
          <Act icon="split" label="Split" word="Split" keys="S" disabled={blank || isBusy} onClick={split} />
          <Act icon="trimstart" label="Trim start to the playhead" keys="Q" disabled={blank || isBusy} onClick={() => trimHere("start")} />
          <Act icon="trimend" label="Trim end to the playhead" keys="W" disabled={blank || isBusy} onClick={() => trimHere("end")} />
          <Act icon="copy" label="Duplicate" word="Duplicate" keys="Ctrl D" disabled={!picked || isBusy} onClick={again_} />
          <Act icon="bin" label="Delete" word="Delete" keys="Del" disabled={!picked || isBusy} onClick={() => remove()} />
          <i aria-hidden="true" />
          <Act icon="magnet" label="Snapping" keys="N" aria-pressed={snaps} onClick={() => setSnaps((on) => !on)} />
          <p role="status" className="ed-busy">{busy && <><span className="working" aria-hidden="true" />{busy}</>}</p>
          {isBusy && <button type="button" className="tool" onClick={() => control.current?.abort()}><Icon name="stop" solid />Stop</button>}
          <span className="ed-zoom">
            <Act icon="less" label="Zoom out" onClick={() => zoomTo((z) => z / 1.5)} />
            <input type="range" aria-label="Zoom" min={Math.log2(least)} max={Math.log2(most)} step={0.05} value={Math.log2(zoom)} aria-valuetext={`${Math.round(zoom)} pixels a second`} onChange={(event) => { const z = 2 ** Number(event.target.value); zoomTo(() => z); }} />
            <Act icon="add" label="Zoom in" onClick={() => zoomTo((z) => z * 1.5)} />
            <Act icon="fit" label="Fit everything" keys="Shift Z" onClick={fitZoom} />
          </span>
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div inert={isBusy} className="ed-hold"><Timeline project={project} library={library} zoom={zoom} picked={picked} scroller={scroller} now={() => at.current} onSeek={seek} onPick={pick} onChange={commit} onRemove={remove} snaps={snaps} onDrop={dropMedia} onMenu={(id, x, y) => { pause(); pick(id); setAsked({ id, x, y }); }} />
          <div className="ed-meter" ref={bars} aria-hidden="true"><i /><i /></div>
        </div>
      </section>

      <Grip side="left" label="Width of the tools" now={panes.left ?? 330} min={280} max={520} onSize={resize("left")} />
      <Grip side="right" label="Width of the agent and adjustments" now={panes.right ?? 330} min={280} max={520} onSize={resize("right")} />
      <Grip side="time" label="Height of the timeline" now={panes.time ?? 320} min={190} max={560} onSize={resize("time")} />

      <Crew ref={hands} project={projectNow} boxes={boxesNow} onShow={seek} />

      {!blank && ready && project.clips.length > 0 && (
        <section className="ed-quick" aria-label="Ask for a change" inert={isBusy}>
          <ul className="ed-ideas" data-small="true" aria-label="Ideas">{ideasFor(project).map(([who, short, wish]) => <li key={who}><button type="button" onClick={() => askCrew(wish)}><Badge who={who} />{short}</button></li>)}</ul>
          <form onSubmit={(event) => { event.preventDefault(); if (quickly.trim()) askCrew(quickly.trim()); }}>
            <input type="text" enterKeyHint="go" value={quickly} maxLength={1000} aria-label="Ask for a change" placeholder="Or ask in your own words" onChange={(event) => setQuickly(event.target.value)} />
            {quickly.trim() ? <button type="submit" className="button">Edit</button> : <Speak label="Speak" limit={60} onText={(said) => setQuickly(said.slice(0, 1000))} />}
          </form>
        </section>
      )}

      <nav className="ed-dock" aria-label="Panels">{dock.map(([id, name, icon]) => <button key={id} type="button" aria-expanded={sheet === id} disabled={isBusy && id !== "agent"} onClick={() => open(id)}><Icon name={icon} />{name}</button>)}</nav>

      {asked && !isBusy && <ClipMenu key={`${asked.id}${asked.x}${asked.y}`} label={asked.id ? "This item" : "Timeline"} x={asked.x} y={asked.y} choices={choicesFor(asked.id)} onClose={(back) => {
        setAsked(null);
        if (back && asked.id) scroller.current?.querySelector<HTMLElement>(`[data-id="${asked.id}"] button`)?.focus({ preventScroll: true });
      }} />}
      <CommandMenu ref={menu} commands={commands} onAsk={blank || isBusy ? undefined : askCrew} />

      <dialog ref={help} className="ed-help-keys" aria-labelledby="keys-title" onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        <div><h2 id="keys-title">Keyboard shortcuts</h2><button type="button" className="ed-act" aria-label="Close" onClick={() => help.current?.close()}><Icon name="close" /></button></div>
        <dl>{shortcuts.map(([key, does]) => <div key={key}><dt>{key}</dt><dd>{does}</dd></div>)}</dl>
      </dialog>

      <dialog ref={dialog} className="ed-export" aria-labelledby="export-title" onCancel={(event) => { if (part >= 0) { event.preventDefault(); control.current?.abort(); } }}>
        <h2 id="export-title">{!made ? "Making your video" : made.length > 1 ? "Your videos are ready" : "Your video is ready"}</h2>
        <p className="aside">{!made ? <>{making && `${making}. `}This happens on your device. Keep this page open.</> : made.length > 1 ? "One for each language." : made[0].file.name}</p>
        <canvas ref={film} hidden={Boolean(made)} role="img" aria-label="Your video, being made" />
        {made ? made.length > 1 ? <ul className="ed-files">{made.map((m) => <li key={m.url}><video src={m.url} controls playsInline aria-label={`Your video in ${m.name}`} /><SaveLink className="button light" href={m.url} file={m.file.name}>Download {m.name}</SaveLink></li>)}</ul> : <video src={made[0].url} controls playsInline aria-label="Your finished video" /> : <progress max={1} value={Math.max(0, part)} aria-label="Progress" />}
        <div className="controls">
          {made ? <>{made.length === 1 && <SaveLink className="button" href={made[0].url} file={made[0].file.name}>Download</SaveLink>}{canShare && <button type="button" className="button light" onClick={() => navigator.share({ files: made.map((m) => m.file) }).catch(() => {})}>Share</button>}<button type="button" className="button light" onClick={() => dialog.current?.close()}>Keep editing</button></> : <button type="button" className="button light" onClick={() => control.current?.abort()}>Stop</button>}
        </div>
        {made?.length === 1 && <WhatNext file={made[0].file} here="editor" />}
      </dialog>
    </div>
  );
}
