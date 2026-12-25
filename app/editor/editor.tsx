"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import * as e from "../../lib/editor.ts";
import type { Language } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { loadPerson } from "../looks/person.ts";
import { styles } from "../looks/looks.ts";
import { shoot } from "../studio/film.ts";
import { Icon } from "../studio/icons.tsx";
import { quiet, takeOver, useRecorder } from "../studio/record.ts";
import { explain } from "../studio/stream.ts";
import { Agent, type Desk } from "./agent.tsx";
import { filmOf, loadFonts, schedule, Stage, type Boxes, type Library } from "./engine.ts";
import { Captions, blankDraft, type Draft } from "./captions.tsx";
import { caption, clipFrom, direct, hear, narrate, nobody, partsToCopy, revoice, tighten, tryOut, useScript, versions, write, type Ears, type Voice } from "./jobs.ts";
import { openMedia, type Media } from "./media.ts";
import type { Mine } from "./own.tsx";
import { Adjust, Looks, Tabs } from "./panels.tsx";
import { clearWork, readFile, readWork, saveFile, saveWork } from "./store.ts";
import { Timeline } from "./timeline.tsx";
import { Direct, Lines, type How } from "./direct.tsx";
import { tongueName, VoicePanel } from "./voice.tsx";

type Tool = "media" | "text" | "voice" | "look";
const clockOf = (s: number) => `${Math.floor(s / 60)}:${(Math.floor((s % 60) * 10) / 10).toFixed(1).padStart(4, "0")}`;
/** True when no clip has any sound that could be a voice. */
const isSilent = (p: e.Project, library: Library) => p.clips.every((c) => c.volume === 0 || !library.get(c.media)?.peaks.some((v) => v > 0.01));
const samples = [["talk", "Tea stall, AI voice"], ["street", "Street"], ["night", "Night"]];

export function Editor() {
  const [project, setProject] = useState<e.Project>(e.empty);
  const [media, setMedia] = useState<Media[]>([]);
  const [ears, setEarsNow] = useState<Ears>({ parts: {}, spoken: {} });
  const [picked, setPicked] = useState("");
  const [tool, setTool] = useState<Tool>("media");
  const [side, setSide] = useState<"agent" | "adjust">("agent");
  const [zoom, setZoom] = useState(40);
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
  const root = useRef<HTMLDivElement>(null), screen = useRef<HTMLCanvasElement>(null), scroller = useRef<HTMLDivElement>(null), clock = useRef<HTMLOutputElement>(null);
  const picker = useRef<HTMLInputElement>(null), dialog = useRef<HTMLDialogElement>(null), film = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null), painting = useRef(false), again = useRef(false), halted = useRef(false);
  const context = useRef<AudioContext | null>(null), run = useRef<{ stop: () => void } | null>(null), control = useRef<AbortController | null>(null);
  chosen.current = picked;

  const show = useCallback((follow = false) => {
    root.current?.style.setProperty("--at", String(at.current));
    if (clock.current) clock.current.textContent = `${clockOf(at.current)} / ${clockOf(e.duration(latest.current))}`;
    const box = scroller.current;
    if (!follow || !box) return;
    const x = at.current * Number(root.current!.dataset.zoom);
    if (x < box.scrollLeft || x > box.scrollLeft + box.clientWidth - 60) box.scrollLeft = Math.max(0, x - 80);
  }, []);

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
    const begin = sound.currentTime + 0.08, nodes = schedule(sound, latest.current, library, from, begin);
    let frame = 0;
    const tick = () => {
      const now = from + Math.max(0, sound.currentTime - begin);
      const only = stopAt.current;
      if (only && now >= only.to) { pause(); at.current = only.from; setStill(only.from); show(true); paint(); return; }
      if (now >= end) { at.current = end; pause(); return; }
      at.current = now;
      show(true);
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

  const fitZoom = useCallback(() => { const wide = scroller.current?.clientWidth ?? 800; setZoom(Math.min(160, Math.max(6, (wide - 48) / Math.max(4, e.duration(latest.current))))); if (scroller.current) scroller.current.scrollLeft = 0; }, []);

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
          put({ ...kept.project, clips: kept.project.clips.filter(has), layers: kept.project.layers.filter(has), sounds: kept.project.sounds.filter(has) });
        }
      } catch (error) { console.warn("The last project couldn't be opened", error); }
      if (!gone) { setReady(true); requestAnimationFrame(() => { if (latest.current.clips.length) fitZoom(); }); }
    })();
    return () => { gone = true; };
  }, [fitZoom, library, put, setEars]);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => saveWork({ project, heard: ears.parts, spoken: ears.spoken, names: ears.names, media: media.map(({ id, name }) => ({ id, name })) }).catch(() => {}), 500);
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
  useEffect(() => () => { run.current?.stop(); run.current = null; control.current?.abort(); stage.current?.close(); stage.current = null; context.current?.close(); context.current = null; }, []);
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
      for (const { file, name } of files) {
        try {
          const m = await openMedia(file, name);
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
      const files = await Promise.all(samples.map(async ([id, name]) => { const r = await fetch(`/samples/${id}.mp4`); if (!r.ok) throw new Error("The sample didn't load. Check your connection and try again."); return { file: new Blob([await r.arrayBuffer()], { type: "video/mp4" }), name: `${name}.mp4` }; }));
      await add(files);
    } catch (error) { setProblem(explain(error)); }
  };

  const split = useCallback(() => { 
    // What's picked is split when the playhead is on it. Otherwise it's the clip under the playhead.
    const p = latest.current, hit = e.find(p, chosen.current), on = hit && at.current > hit.start && at.current < hit.start + hit.length;
    const next = e.split(p, at.current, on ? chosen.current : undefined);
    if (next === p) setProblem("Move the playhead away from the edge of the clip, then split it."); else commit(next);
   }, [commit]);
  const remove = useCallback((id = chosen.current) => { if (!id) return; commit(e.remove(latest.current, id)); setPicked(""); }, [commit]);

  useEffect(() => {
    const keys = (event: globalThis.KeyboardEvent) => {
      const el = event.target as HTMLElement, typing = el.matches("input:not([type=range],[type=radio],[type=checkbox]), textarea, select, [contenteditable]");
      if (typing || dialog.current?.open || control.current || event.altKey) return;
      const main = event.ctrlKey || event.metaKey, key = event.key.toLowerCase();
      if (main && key === "z") { event.preventDefault(); if (event.shiftKey) travel(future, past); else travel(past, future); return; }
      if (main && key === "y") { event.preventDefault(); travel(future, past); return; }
      if (main) return;
      if (key === " " && !el.closest("button, a, label, summary, [role=tab]")) { event.preventDefault(); if (run.current) pause(); else play(); }
      else if (key === "s") split();
      else if (key === "delete" || key === "backspace") remove();
      else if (key === "escape") { setPicked(""); chosen.current = ""; paint(); }
      else if ((key === "arrowleft" || key === "arrowright") && el === document.body) seek(Math.min(e.duration(latest.current), at.current + (key === "arrowleft" ? -1 : 1) * (event.shiftKey ? 1 : 1 / 30)));
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, [paint, pause, play, remove, seek, split, travel]);

  function addText(role: "title" | "caption") {
    const start = Math.min(at.current, Math.max(0, e.duration(project) - 1)), id = e.newId("t");
    commit({ ...project, texts: [...project.texts, { id, role, text: role === "title" ? "Your title" : "Your caption", language: "en-IN", start: e.round(start), length: 3, words: [], place: e.still, keys: [] }] });
    pick(id);
    seek(start + 0.8);
  }
  function addAgain(m: Media, top: boolean) {
    const clip = { ...e.newClip(m.id, m.seconds, m.kind === "image"), id: e.newId(top ? "l" : "c") };
    if (m.kind === "sound") commit({ ...project, sounds: [...project.sounds, { id: e.newId("s"), media: m.id, role: "music", start: e.round(at.current), from: 0, to: e.round(m.seconds), volume: 0.5, speed: 1, ai: false, before: 0, after: 0 }] });
    else if (top) commit({ ...project, layers: [...project.layers, { ...clip, volume: 0, start: e.round(at.current), place: { ...e.still, x: 0.22, y: -0.28 } }] });
    else commit(e.insert(project, clip));
    pick(clip.id);
  }

  const recorder = useRecorder({
    hz: 24000, limit: 120, natural: true,
    onDone: (wav) => { openMedia(wav, "Your recording").then((m) => { addMedia([m]); commit({ ...latest.current, sounds: [...latest.current.sounds, { id: e.newId("s"), media: m.id, role: "voice", start: e.round(at.current), from: 0, to: e.round(m.seconds), volume: 1, speed: 1, ai: false, before: 0, after: 0 }] }); }, (error) => setProblem(explain(error))); },
  });

  async function finish(list: e.Tongue[] = []) {
    if (control.current || !e.duration(project)) return;
    pause();
    const mine = new AbortController();
    control.current = mine;
    halted.current = true;
    setMade(null); setPart(0); setProblem("");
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
  const desk = useMemo<Desk>(() => ({ project: () => latest.current, library, ears: () => hears.current, setEars, own: () => lent.current, voiceOf: (s) => voiceOf.current(s), now: () => at.current, picked: () => chosen.current, commit, addMedia }), [addMedia, commit, library, setEars]);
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
  const line = project.sounds.find((s) => s.id === picked && s.ai && s.said);
  const openLine = (s: e.Sound) => { pick(s.id); seek(s.start); if (matchMedia("(max-width: 62rem)").matches) requestAnimationFrame(() => root.current?.querySelector(".ed-right")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })); };
  const setSpeaker = (language: Language, speaker: "man" | "woman") => setVoice({ language, speaker, voice: voices[language][speaker][0].id });

  return (
    <div className="ed" ref={root} data-zoom={zoom} data-over={over || undefined}
      onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setOver(true); } }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setOver(false); }}
      onDrop={(event) => { event.preventDefault(); setOver(false); fromList(event.dataTransfer.files); }}>
      <h1 className="hidden">Video editor</h1>
      <input ref={picker} type="file" multiple accept="video/*,image/*,audio/*" hidden onChange={(event) => { fromList(event.target.files); event.target.value = ""; }} />

      <section className="ed-panel ed-left" aria-label="Add and style" inert={isBusy}>
        <Tabs label="Tools" tabs={[["media", "Media"], ["text", "Captions"], ["voice", "Voice"], ["look", "Look"]]} value={tool} onChange={setTool}>
          {tool === "media" && (
            <>
              <button type="button" className="button light" disabled={!ready} onClick={() => picker.current?.click()}><Icon name="add" />Add files</button>
              <p className="aside">Videos, photos and sound. They stay on this device.</p>
              <ul className="ed-media">
                {media.filter((m) => !m.name.startsWith("AI voice: ")).map((m) => (
                  <li key={m.id}>
                    {m.thumbs[0] ? <img src={m.thumbs[Math.floor(m.thumbs.length / 3)]} alt="" /> : <span className="ed-noise"><Icon name="sound" /></span>}
                    <div><p title={m.name}>{m.name}</p><div className="controls"><button type="button" className="tool" aria-label={`Add ${m.name} again`} onClick={() => addAgain(m, false)}>Add</button>{m.kind !== "sound" && <button type="button" className="tool" aria-label={`Put ${m.name} on top at the playhead`} onClick={() => addAgain(m, true)}>On top</button>}</div></div>
                  </li>
                ))}
              </ul>
              {media.length > 0 && <button type="button" className="tool" onClick={startOver}>Start a new project</button>}
            </>
          )}
          {tool === "text" && (
            <Captions project={project} silent={silent} draft={draft} voice={speaking} thumb={thumb} onDraft={(next) => setDraft((d) => ({ ...d, ...next }))} onChange={commit} onAdd={addText}
              onVoice={(language, speaker, id) => id ? setVoice({ language, speaker, voice: id }) : setSpeaker(language, speaker)}
              onHear={() => work("Listening and writing captions", async (signal) => {
                const heard = await listened(signal);
                try { commit(await caption(latest.current, heard, draft.tongue || undefined, signal)); }
                catch (error) { if (error instanceof Error && error.message === nobody) setDraft((d) => ({ ...d, way: "script" })); throw error; }
              })}
              onWrite={() => work("Writing a script", async (signal) => { const script = await write(latest.current, library, draft.idea.trim(), voice.language, draft.look, signal); signal.throwIfAborted(); setDraft((d) => ({ ...d, script })); })}
              onUse={() => work(draft.aloud ? "Recording the voice" : "Adding captions", async (signal) => { const made = await useScript(latest.current, draft.script, voice.language, draft.aloud ? speaking : null, signal); signal.throwIfAborted(); addMedia(made.media); commit(made.project); })} />
          )}
          {tool === "voice" && (
            <>
              <VoicePanel project={project} silent={silent} scripted={Boolean(draft.script.trim())} voice={voice} own={own} mine={mine} onOwn={setOwn} onMine={setMine}
                onVoice={(speaker, id) => id ? setVoice({ ...voice, speaker, voice: id }) : setSpeaker(voice.language, speaker)}
                onFind={async () => { let parts; await work("Finding where you talk", async (signal) => { parts = partsToCopy(latest.current, library, await listened(signal)); }); return parts; }}
                clipOf={(part) => clipFrom(part, library)} hear={(language) => tryOut(mine!, language, new AbortController().signal)}
                onMake={makeVersions} onShow={(tongue) => commit(e.showVersion(latest.current, tongue))} onExport={finish} />
              <Lines project={project} picked={picked} onOpen={openLine} />
              <label className="field"><span>Say something new</span><textarea rows={2} maxLength={300} value={say} onChange={(event) => setSay(event.target.value)} placeholder="Type it in the language it&rsquo;s spoken in" /></label>
              <button type="button" className="button light" disabled={!say.trim()} onClick={() => work("Recording the new voice", async (signal) => { const made = await narrate(latest.current, say.trim(), at.current, inTongue(e.scriptOf(say, voice.language)), "warm", signal); signal.throwIfAborted(); addMedia(made.media); commit(made.project); setSay(""); })}>Add it at the playhead</button>
              <h2>Your own sound</h2>
              <div className="controls">
                <button type="button" className="tool" data-live={recorder.recording || undefined} onClick={() => { if (recorder.recording) recorder.stop(); else recorder.start(); }}><Icon name={recorder.recording ? "stop" : "mic"} solid={recorder.recording} />{recorder.recording ? `Finish, ${recorder.seconds}s` : "Record yourself"}</button>
                <button type="button" className="tool" disabled={!project.clips.length} onClick={() => work("Finding the pauses", async (signal) => { const heard = await listened(signal); commit(tighten(latest.current, heard)); })}>Cut long pauses</button>
              </div>
              {recorder.error && <p className="problem" role="alert">{recorder.error}</p>}
            </>
          )}
          {tool === "look" && <Looks project={project} thumb={thumb} onChange={commit} />}
        </Tabs>
      </section>

      <section className="ed-stage" aria-label="Preview">
        <div className="ed-top">
          <input className="ed-name" aria-label="Project name" value={project.name} maxLength={80} disabled={isBusy} onChange={(event) => commit({ ...project, name: event.target.value }, "name")} />
          <button type="button" className="button" disabled={isBusy || !e.duration(project)} onClick={() => finish()}>Export</button>
        </div>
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
          </div>
          {!ready && <p role="status" className="ed-wait">Opening your project<span className="working" aria-hidden="true" /></p>}
          {blank && (
            <div className="ed-blank">
              <p className="ed-big">Drop your video here</p>
              <p className="aside">Cut it, caption it and give it a new voice. Or just tell the agent what you want.</p>
              <div className="controls"><button type="button" className="button" disabled={isBusy} onClick={() => picker.current?.click()}><Icon name="add" />Choose files</button><button type="button" className="button light" disabled={isBusy} onClick={trySample}>Try our sample</button></div>
            </div>
          )}
        </div>
        <div className="ed-play">
          <button type="button" className="tool" aria-label="Back to the start" onClick={() => seek(0)}><Icon name="back" /></button>
          <button type="button" className="ed-go" aria-label={playing ? "Pause" : "Play"} disabled={blank || !ready} onClick={() => { if (playing) pause(); else play(); }}><Icon name={playing ? "pause" : "play"} solid={!playing} /></button>
          <output ref={clock} aria-live="off">0:00.0 / 0:00.0</output>
        </div>
      </section>

      <section className="ed-panel ed-right" aria-label="Agent and adjustments">
        <Tabs label="Editing" tabs={[["agent", "Agent"], ["adjust", "Adjust"]]} value={side} onChange={setSide}>
          <div hidden={side !== "agent"} className="ed-fill"><Agent desk={desk} project={project} busy={isBusy} run={(job) => work("The agent is editing", job)} /></div>
          {side === "adjust" && <div inert={isBusy}><Adjust project={project} picked={picked} at={still} room={(id) => { const hit = e.find(project, id); return hit && hit.kind !== "text" ? library.get(hit.item.media)?.seconds || Infinity : Infinity; }} onChange={commit} onSeek={seek} onRemove={() => remove()}>
            {line && <Direct key={`${line.id}${line.media}`} line={line} busy={busy === "Performing the line"} lost={Boolean(line.by?.own && !lent.current)} onPerform={(how) => perform(line.id, how)} onHear={() => hearLine(line.id)}
              onTake={(n) => { commit(e.putTake(latest.current, line.id, e.takesOf(line)[n])); setTimeout(() => { hearLine(line.id); focusOn(".ed-takes :checked"); }, 80); }} onLend={() => { setTool("voice"); setOwn(true); }} />}
          </Adjust></div>}
        </Tabs>
      </section>

      <section className="ed-panel ed-time" aria-label="Timeline">
        <div className="ed-tools">
          <button type="button" className="tool" disabled={!steps.back || isBusy} onClick={() => travel(past, future)}><Icon name="undo" /><span>Undo</span></button>
          <button type="button" className="tool" disabled={!steps.on || isBusy} onClick={() => travel(future, past)}><Icon name="redo" /><span>Redo</span></button>
          <button type="button" className="tool" disabled={blank || isBusy} onClick={split}><Icon name="split" /><span>Split</span></button>
          <button type="button" className="tool" disabled={!picked || isBusy} onClick={() => remove()}><Icon name="bin" /><span>Delete</span></button>
          <p role="status" className="ed-busy">{busy && <><span className="working" aria-hidden="true" />{busy}</>}</p>
          {isBusy && <button type="button" className="tool" onClick={() => control.current?.abort()}><Icon name="stop" solid />Stop</button>}
          <span className="ed-zoom"><button type="button" className="tool" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(4, z / 1.5))}><Icon name="less" /></button><button type="button" className="tool" onClick={fitZoom}>Fit</button><button type="button" className="tool" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(300, z * 1.5))}><Icon name="add" /></button></span>
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div inert={isBusy} className="ed-hold"><Timeline project={project} library={library} zoom={zoom} picked={picked} scroller={scroller} now={() => at.current} onSeek={seek} onPick={pick} onChange={commit} onRemove={remove} /></div>
      </section>

      <dialog ref={dialog} className="ed-export" aria-labelledby="export-title" onCancel={(event) => { if (part >= 0) { event.preventDefault(); control.current?.abort(); } }}>
        <h2 id="export-title">{!made ? "Making your video" : made.length > 1 ? "Your videos are ready" : "Your video is ready"}</h2>
        <p className="aside">{!made ? <>{making && `${making}. `}This happens on your device. Keep this page open.</> : made.length > 1 ? "One for each language." : made[0].file.name}</p>
        <canvas ref={film} hidden={Boolean(made)} role="img" aria-label="Your video, being made" />
        {made ? made.length > 1 ? <ul className="ed-files">{made.map((m) => <li key={m.url}><video src={m.url} controls playsInline aria-label={`Your video in ${m.name}`} /><a className="button light" href={m.url} download={m.file.name}>Download {m.name}</a></li>)}</ul> : <video src={made[0].url} controls playsInline aria-label="Your finished video" /> : <progress max={1} value={Math.max(0, part)} aria-label="Progress" />}
        <div className="controls">
          {made ? <>{made.length === 1 && <a className="button" href={made[0].url} download={made[0].file.name}>Download</a>}{canShare && <button type="button" className="button light" onClick={() => navigator.share({ files: made.map((m) => m.file) }).catch(() => {})}>Share</button>}<button type="button" className="button light" onClick={() => dialog.current?.close()}>Keep editing</button></> : <button type="button" className="button light" onClick={() => control.current?.abort()}>Stop</button>}
        </div>
      </dialog>
    </div>
  );
}
