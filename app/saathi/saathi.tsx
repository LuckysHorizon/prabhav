"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { sourceAt, type Plan } from "../../lib/describe.ts";
import { batches, longest } from "../../lib/revoice.ts";
import type { Wish } from "../../lib/saathi.ts";
import { spoken } from "../../lib/shelf.ts";
import { languageCodes, languages, type Language } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { stillsAt } from "../describe/film.ts";
import { hearVideo, makeVideo, newId, recordCues, writeCues, type Cast, type Cue, type Heard } from "../describe/work.ts";
import { json, send } from "../editor/jobs.ts";
import { Pick, tongues } from "../pick.tsx";
import { voiced } from "../revoice/recast.tsx";
import { openVideo, type Source } from "../revoice/video.ts";
import { Icon } from "../studio/icons.tsx";
import { explain } from "../studio/stream.ts";
import { keepEar, listen, type Ears, type Hold, type OpenEar } from "./ears.ts";
import phrases from "./phrases.json";
import { chooseFolder, lastFolder, opensFolders, practice, shelfOf, type Shelf } from "./shelf.ts";
import { speaker } from "./sounds.ts";
import { showSpoken } from "../tour.tsx";
import { isEcho } from "./turns.ts";

type Phrase = keyof (typeof phrases)["en-IN"];
type Say = { id: Phrase; in?: Language } | { text: string } | { clip: { sound: Float32Array; hz: number }; text: string };
/** What a tap does now. There is only ever one answer. */
type Mode = "start" | "asking" | "tour" | "pick" | "talk" | "listening" | "thinking" | "working" | "save" | "play" | "playing";
type Work = { cues: Cue[]; summary: string; language: Language };
type Made = { url: string; file: File; plan: Plan };

/** Said by the button itself. "Talk" stays the same while it listens, so a screen reader doesn't talk into the recording. */
const taps: Record<Mode, { name: string; shown: string }> = {
  start: { name: "Start Saathi, the voice guide", shown: "Tap anywhere to start" },
  asking: { name: "Say your language", shown: "Say your language" },
  tour: { name: "Next", shown: "Say next, or tap" },
  pick: { name: "Choose a video", shown: "Tap to choose a video" },
  talk: { name: "Talk to Saathi", shown: "Tap to talk" },
  listening: { name: "Talk to Saathi", shown: "Listening" },
  thinking: { name: "Talk to Saathi", shown: "One moment" },
  working: { name: "Saathi is working", shown: "Working" },
  save: { name: "Save your video", shown: "Tap to save" },
  play: { name: "Play your video", shown: "Tap to play" },
  playing: { name: "Pause and talk to Saathi", shown: "Tap to pause and talk" },
};
/** The same phrases without the tap, for when Saathi is already listening. */
const handsFree: Partial<Record<Phrase, Phrase>> = { chosen: "freeChosen", after: "freeAfter", unclear: "freeUnclear", nothingYet: "freeNothing", removedLast: "freeNothing", stopped: "freeStopped" };
/** What Saathi says on the first visit, one card each, and how long it waits for "next" before it goes on by itself. */
const walk = ["tour1", "tour2", "tour3", "tour4", "tour5"] as const, linger = 3500, seen = "saathi-shown";
/** Videos read out at a time, minutes of silence before the microphone goes off, and misheard turns in a row that turn it off too. */
const few = 4, idle = 3, astray = 4;
/** iPhones only save a file from a real tap. */
const needsTap = () => /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent);
const wordsFor = (id: Phrase, language: Language) => phrases[language][id];
const isLimit = (error: unknown) => (error as { status?: number }).status === 429 || (error instanceof Error && error.message.startsWith("Rate limit hit"));
/** What to say about a failure. 503 means that Sarvam has too much to do, so trying again later helps. */
const trouble = (error: unknown): Phrase => isLimit(error) ? "limit" : (error as { status?: number }).status === 503 ? "crowded" : "wrong";
/** Pieces short enough for one recording, cut at the ends of sentences. */
const pieces = (text: string) => batches((text.match(/[^.!?।॥]+[.!?।॥]*/gu) ?? [text]).map((t) => ({ text: t.trim().slice(0, 300) })).filter((t) => /[\p{L}\p{N}]/u.test(t.text)));

export function Saathi() {
  const [mode, setShown] = useState<Mode>("start");
  const [language, setLanguage] = useState<Language>("hi-IN");
  const [voice, setVoice] = useState<"saathi" | "reader">("saathi");
  const [said, setSaid] = useState("");
  const [live, setLive] = useState("");
  const [heard, setHeard] = useState("");
  const [part, setPart] = useState(0);
  const [film, setFilm] = useState<Made | null>(null);
  const [typed, setTyped] = useState("");
  const [free, setFree] = useState(true);
  const [awake, setAwake] = useState(false);
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [touring, setTouring] = useState(false);

  const button = useRef<HTMLButtonElement>(null), picker = useRef<HTMLInputElement>(null), video = useRef<HTMLVideoElement>(null), sun = useRef<HTMLSpanElement>(null);
  const sounds = useRef<ReturnType<typeof speaker> | null>(null), ears = useRef<Ears | null>(null), control = useRef<AbortController | null>(null);
  // The conversation runs across many waits, so it reads what is true now from here and not from an old render.
  const now = useRef({ mode: "start" as Mode, language: "hi-IN" as Language, reader: false, follow: true, turn: 0, last: [] as Say[], source: null as Source | null, sound: null as Heard | null, work: null as Work | null, made: null as Made | null, past: [] as (Work | null)[], at: -1, shared: null as File | null,
    free: true, ear: null as OpenEar | null, muted: false, before: "talk" as Mode, cut: "", deaf: false, lastVoice: 0, missed: 0, waking: false,
    shelf: null as Shelf | null, from: 0, knownFolder: false, single: false, saved: true, asked: null as (() => void) | null, step: -1, asks: 0, log: [] as { they: string; saathi: string }[] });

  const go = (next: Mode) => {
    now.current.mode = next; setShown(next);
    // Whatever else begins, the cards are done.
    if (now.current.step >= 0 && !["tour", "listening", "thinking"].includes(next)) { now.current.step = -1; setTouring(false); showSpoken(null); }
  };
  const cast = (l: Language): Cast => ({ language: l, speaker: "woman", voice: voices[l].woman[0].id });

  useEffect(() => {
    sounds.current = speaker();
    const s = now.current;
    try {
      const kept = localStorage.getItem("saathi-language"), known = navigator.languages.map((l) => languageCodes.find((c) => l.toLowerCase().startsWith(languages[c].html))).find(Boolean);
      // English is often only the phone's setting, so it isn't taken as a choice.
      s.language = languageCodes.find((c) => c === kept) ?? (known && known !== "en-IN" ? known : "hi-IN");
      s.follow = !kept;
      s.reader = localStorage.getItem("saathi-voice") === "reader";
      s.free = localStorage.getItem("saathi-listens") !== "tap";
      setLanguage(s.language); setVoice(s.reader ? "reader" : "saathi"); setFree(s.free);
      // Someone who has used it hands-free before may not need even the first tap, where the browser lets a page speak by itself.
      if (s.free && !s.reader && localStorage.getItem("saathi-listens") === "free") micAllowed().then(async (yes) => {
        if (!yes || s.mode !== "start") return;
        sounds.current?.wake(); await new Promise((r) => setTimeout(r, 400));
        if (sounds.current?.awake() && s.mode === "start") begin();
      });
    } catch { /* Private windows may refuse storage. The choices then last for this visit. */ }
    button.current?.focus({ preventScroll: true });
    // React has no event for closing the picker without a choice, and silence there would leave someone lost.
    const files = picker.current, cancelled = () => { s.muted = false; button.current?.focus(); say({ id: "cancelled" }); };
    // The microphone is off while the page is out of sight, and after a long silence.
    const visible = () => { if (document.hidden) { if (s.mode === "listening") go(s.before); shut(); } else if (s.waking) { s.waking = false; arm(); } };
    document.addEventListener("visibilitychange", visible);
    // "Show me around" in Help, and the buttons on the cards.
    const again = () => { sounds.current!.wake(); if (s.mode === "start") { s.asks = -1; begin(); } else if (!["working", "thinking", "listening"].includes(s.mode)) { hush(); step(0); } };
    const press = (event: Event) => { const n = (event as CustomEvent<number>).detail; if (s.step < 0) return; hush(); s.ear?.reset(); if (n < 0) leave(); else step(n); };
    addEventListener("prabhav-tour", again); addEventListener("prabhav-spoken-step", press);
    const clock = setInterval(() => {
      if (["working", "thinking", "playing", "listening"].includes(s.mode) || sounds.current?.sounding()) s.lastVoice = performance.now();
      else if (s.ear && performance.now() - s.lastVoice > idle * 60_000) doze();
    }, 5000);
    files?.addEventListener("cancel", cancelled);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/saathi-worker.js", { scope: "/saathi" }).catch(() => {});
    if (new URLSearchParams(location.search).has("shared")) takeShared().then((file) => { s.shared = file; }).catch(() => {});
    return () => { files?.removeEventListener("cancel", cancelled); document.removeEventListener("visibilitychange", visible); removeEventListener("prabhav-tour", again); removeEventListener("prabhav-spoken-step", press); clearInterval(clock); s.ear?.close(); s.ear = null; s.free = false; control.current?.abort(); ears.current?.drop(); sounds.current?.close(); s.source?.close(); if (s.made) URL.revokeObjectURL(s.made.url); s.turn = -1; };
  }, []);

  /** Where to wait: with a video, or videos to choose from, there is something to talk about. */
  const home = (): Mode => now.current.source || now.current.shelf ? "talk" : "pick";
  const isFree = () => now.current.free && !now.current.reader;

  /** What the open microphone may do at this moment. */
  function hold(): Hold {
    const s = now.current;
    if (!isFree() || s.muted || document.hidden || s.mode === "start" || s.mode === "thinking") return "shut";
    if (s.mode === "listening") return "open";
    return s.mode === "playing" || sounds.current!.sounding() ? s.deaf ? "shut" : "guarded" : "open";
  }
  function shut() { const s = now.current; if (s.ear) s.waking = true; s.ear?.close(); s.ear = null; setAwake(false); }
  /** Opens the microphone for good, until it is told to rest. False when the browser doesn't allow it. */
  async function arm(): Promise<boolean> {
    const s = now.current;
    if (!isFree()) return false;
    if (s.ear) return true;
    try {
      const ear = await keepEar({
        hold, onLevel: (level) => sun.current?.style.setProperty("--level", level.toFixed(2)),
        onStart: (over) => {
          s.lastVoice = performance.now();
          if (s.mode === "working") { if (over) hush(); return; }
          s.before = s.mode;
          // What is playing is remembered, to tell a person from the phone hearing itself.
          s.cut = !over ? "" : s.mode === "playing" ? [...s.work?.cues.map((c) => c.text) ?? [], ...s.sound?.words.map((w) => w.text) ?? []].join(" ") : wordsSaid(s.last);
          if (over) hush();
          go("listening"); setHeard("");
        },
        onDone: async (wav, over) => {
          if (now.current.turn < 0) return;
          if (!wav) { if (s.mode === "listening") back(); return; }
          if (s.mode !== "working") { go("thinking"); sounds.current!.signal("heard"); }
          understand({ sound: await inText(wav) }, over);
        },
        onLost: () => { s.ear = null; setAwake(false); if (s.mode === "listening") go(home()); say({ id: "rest" }); },
      });
      if (!isFree() || s.turn < 0 || s.ear) { ear.close(); return Boolean(s.ear); }
      s.ear = ear; s.lastVoice = performance.now(); s.missed = 0; setAwake(true);
      return true;
    } catch (error) { console.error(error); return false; }
  }
  /** Nothing was meant for Saathi, so everything goes on as it was. */
  function back() {
    const s = now.current;
    if (s.before === "tour") { go("tour"); wait(s.step); return; }
    if (s.before !== "playing") { go(s.before); return; }
    go("playing"); video.current?.play().catch(() => go("play"));
  }
  function doze() { const s = now.current; shut(); s.waking = false; if (s.mode !== "working") go(home()); say({ id: "rest" }); }
  const wordsSaid = (list: Say[]) => list.map((x) => "id" in x ? wordsFor(x.id, x.in ?? now.current.language) : x.text).join(" ");

  /** Says these one after another. False when a tap or something newer cut in. */
  async function say(...asked: Say[]): Promise<boolean> {
    const s = now.current, list = asked.map((x): Say => "id" in x && s.ear ? { ...x, id: handsFree[x.id] ?? x.id } : x), mine = ++s.turn, lang = s.language, words = wordsSaid(list);
    const turn = s.log.at(-1);
    if (turn && s.mode !== "working") turn.saathi = words.slice(0, 300);
    if (list.length) s.last = list;
    sounds.current!.stop();
    setSaid(words);
    if (s.reader) { setLive(""); await new Promise((r) => setTimeout(r, 60)); if (mine === s.turn) setLive(words); return mine === s.turn; }
    for (const x of list) {
      try {
        const buffers = "id" in x ? [await sounds.current!.load(`/saathi/${(x.in ?? lang).slice(0, 2)}/${x.id}.mp3`)]
          : "clip" in x ? [sounds.current!.of(x.clip.sound, x.clip.hz)]
          : (await Promise.all(pieces(x.text).map((group) => voiced(group.map((g) => ({ ...g, emotion: "warm" as const })), lang, "woman", cast(lang).voice)))).flat().map((c) => sounds.current!.of(c.sound, c.hz));
        for (const b of buffers) { if (mine !== s.turn || !await sounds.current!.play(b)) return false; }
      } catch {
        // The voice failed. The words still reach a screen reader.
        if (mine === s.turn) setLive("id" in x ? wordsFor(x.id, lang) : x.text);
      }
      if (mine !== s.turn) return false;
    }
    if (mine === s.turn && s.ear && ["talk", "tour", "asking"].includes(s.mode)) sounds.current!.signal("listen");
    return mine === s.turn;
  }
  const hush = () => { now.current.turn++; sounds.current!.stop(); video.current?.pause(); };

  function speakIn(next: Language) {
    const s = now.current;
    s.language = next; s.follow = false; setLanguage(next);
    try { localStorage.setItem("saathi-language", next); } catch { /* It lasts for this visit. */ }
  }

  /** Runs something slow. Its end, its failure and its being stopped are all said aloud. */
  async function during(job: (signal: AbortSignal) => Promise<void>) {
    // Once a video is open, a failure never sends anyone back to choosing it.
    const after = home;
    control.current?.abort();
    const mine = new AbortController();
    control.current = mine;
    go("working"); setPart(0); sounds.current!.work();
    let awake: WakeLockSentinel | undefined;
    navigator.wakeLock?.request("screen").then((lock) => { if (mine.signal.aborted || control.current !== mine) lock.release(); else awake = lock; }).catch(() => {});
    try { await job(mine.signal); }
    catch (error) {
      if (mine.signal.aborted) return;
      console.error(error);
      go(after());
      say({ id: trouble(error) });
      setHeard(explain(error));
    } finally {
      awake?.release();
      if (control.current === mine) { control.current = null; sounds.current?.rest(); if (now.current.mode === "working") go(after()); }
    }
  }

  function open(file: File) {
    const s = now.current;
    setHeard("");
    during(async (signal) => {
      say({ id: "opening" });
      let next: Source;
      try { next = await openVideo(file); }
      catch { if (!signal.aborted) { go(home()); say({ id: "cantOpen" }, ...s.shelf ? [{ id: "listPick" as const }] : []); } return; }
      if (signal.aborted) { next.close(); return; }
      s.source?.close();
      if (s.made) URL.revokeObjectURL(s.made.url);
      Object.assign(s, { source: next, sound: null, work: null, made: null, past: [], at: next.seconds / 2, saved: true });
      setFilm(null);
      // Says what was picked, because a list of file names in a phone doesn't.
      // It is only a help: without it the video can still be described.
      const answer = await look(`Say that the video is ${Math.round(next.seconds)} seconds long. Then say in one short sentence what it shows, so I know that I picked the right one.`, signal).catch((error) => { if (isLimit(error)) throw error; return ""; });
      if (signal.aborted) return;
      go("talk"); sounds.current!.rest();
      await say(...answer ? [{ text: answer }] : [], { id: "chosen" });
    });
  }
  const look = async (question: string, signal: AbortSignal) => {
    const s = now.current;
    return (await send<{ answer: string }>("/api/describe/ask", json({ language: s.language, question: question.slice(0, 300), about: "", stills: await stillsAt(s.source!, s.at) }, signal))).answer;
  };

  /** Records the lines, makes the video and plays it. */
  async function finish(work: Work, signal: AbortSignal, undoing = false) {
    const s = now.current, source = s.source!, cues = [...work.cues].sort((a, b) => a.at - b.at);
    const clips = await recordCues(cues, cast(work.language));
    if (signal.aborted) return;
    const { blob, kind, plan } = await makeVideo(source, s.sound!, cues, clips, true, document.createElement("canvas"), setPart, signal);
    if (s.made) URL.revokeObjectURL(s.made.url);
    if (undoing) s.past.pop(); else s.past.push(s.work);
    s.work = { ...work, cues };
    s.made = { url: URL.createObjectURL(blob), file: new File([blob], `${source.name.replace(/\.\w+$/, "")} (described in ${languages[work.language].name}).${kind}`, { type: blob.type }), plan };
    s.saved = false;
    setFilm(s.made);
    sounds.current!.rest();
    const doubts: Say[] = cues.some((c) => !c.sure) ? [{ id: "unsure" }] : [];
    // A screen reader would talk over the video, so it waits for a tap.
    if (s.reader) { go("play"); say(...doubts, { id: "playTap" }); return; }
    go("play");
    if (await say(...doubts, { id: "ready" })) await play();
  }
  const describe = () => during(async (signal) => {
    const s = now.current;
    say({ id: "describing" });
    s.sound ??= await hearVideo(s.source!, signal);
    const written = await writeCues(s.source!, s.sound, { language: s.language, about: "", waits: true }, signal);
    if (signal.aborted) return;
    if (!written?.cues.length) throw new Error("This video couldn't be described. Try another one.");
    await finish({ language: s.language, ...written }, signal);
  });
  /** Changes the lines. A failure leaves everything as it was. */
  function change(cues: Cue[]) {
    const s = now.current, before = s.work!;
    if (!cues.length) { s.past.push(before); s.work = null; go("talk"); say({ id: "removedLast" }); return; }
    during(async (signal) => {
      say({ id: "changed" });
      await finish({ ...before, cues }, signal);
    });
  }

  async function play() {
    const v = video.current;
    if (!v) return;
    go("playing");
    v.currentTime = 0;
    try { await v.play(); }
    catch { if (now.current.mode === "playing") { go("play"); say({ id: "playTap" }); } }
  }

  /** Saves nothing and loses nothing until they say yes. */
  function confirm(then: () => void, ...list: Say[]) { now.current.asked = then; go("talk"); say(...list); }

  /** Shows the videos in the folder by saying them, a few at a time. */
  function list(from: number, ...first: Say[]) {
    const s = now.current, items = s.shelf?.items ?? [];
    if (!items.length) { choosing(...first); return; }
    s.from = from < items.length ? from : 0;
    go("talk");
    say(...first, { id: "listStart" }, { text: items.slice(s.from, s.from + few).map((v, i) => `${s.from + i + 1}, ${spoken(v, s.language)}.`).join(" ") }, { id: "listPick" });
  }
  /** Browsers want one real tap before a page may see any file. Until then there are practice videos, which need only a voice. */
  function choosing(...first: Say[]) { go("pick"); say(...first, isFree() ? { id: "practice" } : { id: opensFolders() ? "folder" : "files" }); }
  function put(shelf: Shelf | null) { now.current.shelf = shelf?.items.length ? shelf : null; setShelf(now.current.shelf); }
  /** Runs straight from a tap. */
  async function pickFolder() {
    const s = now.current;
    hush(); s.muted = true;
    try {
      const known = s.knownFolder ? await lastFolder(true) : null;
      s.knownFolder = false;
      // Spoken while the computer's own window is open, because that window shows no videos and looks wrong.
      if (!known || known === "ask") say({ id: "folderHow" });
      const found = known && known !== "ask" ? known : await chooseFolder();
      s.muted = false; button.current?.focus();
      if (!found) { s.single = true; say({ id: "cancelled" }); return; }
      if (!found.items.length) { choosing({ id: "noMatch" }); return; }
      put(found); list(0);
    } catch (error) { console.error(error); s.muted = false; s.single = true; say({ id: "cancelled" }); }
  }
  async function openFrom(at: number) {
    const s = now.current, item = (s.shelf ?? practice).items[at];
    if (!item) { go(home()); say({ id: "noMatch" }); return; }
    try { open(await item.file()); } catch { go(home()); say({ id: "noMatch" }); }
  }

  /** The first question, in the likeliest language and in one more, because nothing is known yet. */
  function askLanguage() {
    const s = now.current;
    go("asking");
    say({ id: "askLanguage" }, { id: "askLanguage", in: s.language === "en-IN" ? "hi-IN" : "en-IN" });
  }
  function chosen(next: Language) { speakIn(next); hush(); step(0); }

  /** One card, said aloud. It goes on by itself after a moment, or as soon as they say "next". */
  async function step(n: number) {
    const s = now.current;
    if (n >= walk.length) { leave(); return; }
    s.step = Math.max(0, n); s.before = "tour"; setTouring(true); go("tour");
    showSpoken({ texts: walk.map((id) => wordsFor(id, s.language)), language: languages[s.language].html, n: s.step });
    if (await say({ id: walk[s.step] })) wait(s.step);
  }
  async function wait(n: number) {
    const s = now.current, turn = s.turn;
    // A screen reader takes its own time, so there only a tap or a button goes on.
    if (s.reader) return;
    await new Promise((r) => setTimeout(r, linger));
    if (s.mode === "tour" && s.step === n && s.turn === turn) step(n + 1);
  }
  const shown = () => { try { localStorage.setItem(seen, "yes"); } catch { /* It may be shown again. */ } };
  function leave() { shown(); if (now.current.source) { go("talk"); say({ id: "chosen" }); } else arrive(); }
  /** Says which videos there are, or how to show some. */
  async function arrive(...first: Say[]) {
    const s = now.current;
    if (!s.shelf) {
      const known = await lastFolder(false);
      s.knownFolder = known === "ask";
      if (known && known !== "ask" && known.items.length) put(known);
    }
    list(0, ...first);
  }
  /** What was said to the first question or during the walk. False when it was a request of its own. */
  function guided(wish: Wish): boolean {
    const s = now.current;
    if (s.before === "asking") {
      if (wish.deed === "language") chosen(wish.language);
      else if (s.asks++ < 1) askLanguage();
      else step(0);
      return true;
    }
    if (s.step < 0) return false;
    switch (wish.deed) {
      case "next": case "yes": step(s.step + 1); return true;
      case "back": step(s.step - 1); return true;
      case "repeat": case "unclear": case "help": step(s.step); return true;
      case "skip": case "stop": case "no": leave(); return true;
      case "language": chosen(wish.language); return true;
      default: shown(); return false;
    }
  }

  async function act(wish: Wish) {
    const s = now.current, pending = s.asked;
    s.asked = null;
    if (wish.deed === "yes" || wish.deed === "no") {
      if (wish.deed === "yes" && pending) pending(); else { go(home()); say({ id: "kept" }); }
      return;
    }
    if (wish.deed === "language") { speakIn(wish.language); go("talk"); if (s.source) say({ id: "language" }, { id: "chosen" }); else if (isFree()) list(0, { id: "language" }); else { go("pick"); say({ id: "language" }, { id: "welcome" }); } return; }
    if (wish.language !== s.language) speakIn(wish.language);
    const work = s.work?.language === s.language ? s.work : null, cues = work?.cues ?? [];
    const none = () => { go("talk"); say({ id: "nothingYet" }); };
    if (!s.source && ["describe", "ask", "play", "read", "change", "remove", "add", "undo", "summary", "save"].includes(wish.deed)) { list(0); return; }
    switch (wish.deed) {
      case "list": list(0); return;
      case "more": list(s.from + few); return;
      case "open": {
        if (wish.line < 0) { go(home()); say({ id: "noMatch" }); return; }
        if (s.made && !s.saved) confirm(() => openFrom(wish.line), { id: "sureSwitch" }); else openFrom(wish.line);
        return;
      }
      case "describe": describe(); return;
      case "ask": during(async (signal) => {
        const answer = await look(wish.text, signal);
        if (signal.aborted) return;
        go("talk"); sounds.current!.rest();
        await say({ text: answer });
      }); return;
      case "play": if (s.made) await play(); else none(); return;
      case "read": {
        if (!work) return none();
        during(async (signal) => {
          const clips = await recordCues(cues, cast(work.language));
          if (signal.aborted) return;
          go("talk"); sounds.current!.rest();
          await say(...cues.flatMap((c, i): Say[] => wish.line >= 0 && wish.line !== i ? [] : [...i < 8 ? [{ id: `line${i + 1}` as Phrase }] : [], { clip: clips[i], text: c.text }]));
        });
        return;
      }
      case "change": change(cues.map((c, i) => i === wish.line ? { ...c, text: wish.text, english: wish.english, sure: true } : c)); return;
      case "remove": confirm(() => change(cues.filter((_, i) => i !== wish.line)), ...wish.line < 8 ? [{ id: `line${wish.line + 1}` as Phrase }] : [], { text: cues[wish.line].text }, { id: "sureRemove" }); return;
      case "add": if (work) change([...cues, { id: newId(), at: wish.at, text: wish.text, english: wish.english, sure: true }]); else none(); return;
      case "undo": {
        const before = s.past.at(-1);
        if (!before) { go("talk"); say({ id: "noUndo" }); return; }
        during(async (signal) => { say({ id: "changed" }); await finish(before, signal, true); });
        return;
      }
      case "summary": if (work) { go("talk"); say({ text: work.summary }); } else none(); return;
      case "save": if (s.made && s.ear && !needsTap()) keep(); else if (s.made) { go("save"); say({ id: "saveTap" }); } else none(); return;
      case "another": if (s.shelf || isFree()) list(0); else { go("pick"); say({ id: "another" }); } return;
      case "repeat": go("talk"); say(...s.last); return;
      case "stop": go(home()); say({ id: "stopped" }); return;
      default: go(home()); say({ id: wish.deed === "help" ? "help" : "unclear" });
    }
  }

  async function understand(request: { sound: string } | { typed: string }, over = false) {
    const s = now.current, open = "sound" in request && Boolean(s.ear), aside = s.mode === "working";
    const mine = new AbortController();
    // While it works, only "stop" is listened for, and the work goes on meanwhile.
    if (!aside) { go("thinking"); control.current = mine; }
    // The original moment that is on screen, also when the finished video is the one playing.
    const v = video.current;
    if (v && s.made && v.currentTime > 0.1) s.at = sourceAt(s.made.plan, v.currentTime);
    try {
      const lines = s.work?.language === s.language ? s.work.cues.map(({ at, text }) => ({ at, text })) : [];
      const wish = await send<Wish>("/api/saathi", json({ ...request, language: s.language, follow: s.follow, seconds: s.source?.seconds ?? 0, at: Math.max(0, s.at), lines, open, asked: Boolean(s.asked), past: s.log,
        choosing: s.before === "asking" && open, touring: s.step >= 0, videos: (s.shelf ?? practice).items.slice(0, 30).map((v) => s.shelf ? spoken(v, s.language) : v.name) }, mine.signal));
      if (mine.signal.aborted || s.turn < 0) return;
      if (aside) {
        if (wish.deed === "stop") stop();
        else if (s.mode === "working" && wish.deed !== "ignore" && wish.deed !== "unclear") say({ id: "busy" });
        return;
      }
      if (open && over && isEcho(wish.heard, s.cut)) {
        // The phone heard itself. From now on it waits for its turn to end before it listens.
        s.deaf = true;
        if (s.before === "playing") back(); else if (s.before === "tour") step(s.step); else { go(s.before); say(...s.last); }
        return;
      }
      if (open && (wish.deed === "ignore" || wish.deed === "unclear")) {
        if (++s.missed >= astray) { doze(); return; }
        if (wish.deed !== "ignore" && guided(wish)) return;
        if (wish.deed === "ignore") { sounds.current!.signal("missed"); back(); return; }
        go(home()); say({ id: "unclear" }); return;
      }
      s.missed = 0;
      setHeard(wish.heard);
      if (guided(wish)) return;
      s.log = [...s.log, { they: wish.heard, saathi: "" }].slice(-6);
      await act(wish);
    } catch (error) {
      if (mine.signal.aborted || aside) return;
      go(home()); setHeard(explain(error));
      if (isLimit(error)) { shut(); s.waking = false; }
      say({ id: trouble(error) });
    } finally { if (control.current === mine) control.current = null; }
  }

  async function hear() {
    hush();
    const s = now.current;
    go("listening"); setHeard("");
    sounds.current!.signal("listen");
    try {
      const mine = await listen((level) => sun.current?.style.setProperty("--level", level.toFixed(2)), async (wav) => {
        ears.current = null;
        if (now.current.turn < 0) return;
        sounds.current!.signal("heard");
        if (!wav) { go("talk"); say({ id: "unclear" }); return; }
        understand({ sound: await inText(wav) });
      });
      if (s.mode !== "listening") mine.drop(); else ears.current = mine;
    } catch { go("talk"); say({ id: "micBlocked" }); }
  }

  function keep() {
    const s = now.current;
    Object.assign(document.createElement("a"), { href: s.made!.url, download: s.made!.file.name }).click();
    s.saved = true;
    go("talk"); say({ id: "saved" });
  }
  /** A phone's own Share sheet only opens from a real tap, so this runs straight from one. */
  async function save() {
    const { file } = now.current.made!;
    go("talk");
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      hush();
      try { await navigator.share({ files: [file] }); now.current.saved = true; say({ id: "after" }); return; }
      catch (error) { if (error instanceof Error && error.name === "AbortError") { say({ id: "after" }); return; } }
    }
    keep();
  }

  /** The first tap. Browsers want it before a page may speak. */
  async function begin() {
    const s = now.current;
    const start = (first?: Say) => {
      if (s.shared) { const file = s.shared; s.shared = null; open(file); return true; }
      if (first) { go("pick"); say(first); }
      return false;
    };
    if (!isFree()) { if (s.asks < 0) { s.asks = 0; step(0); } else start({ id: "welcome" }); return; }
    go("thinking");
    // The browser's own question comes up in silence, so Saathi says that it will.
    if (!await micAllowed()) await say({ id: "micAsk" });
    if (!await arm()) { s.free = false; setFree(false); if (!start()) { go("pick"); say({ id: "micBlocked" }, { id: "welcome" }); } return; }
    try { localStorage.setItem("saathi-listens", "free"); } catch { /* It lasts for this visit. */ }
    if (start()) return;
    let first = s.asks < 0;
    try { first ||= !localStorage.getItem(seen); } catch { /* Then it isn't shown each time. */ }
    if (first) { s.asks = 0; askLanguage(); } else arrive({ id: "freeWelcome" });
  }

  function tap() {
    const s = now.current;
    sounds.current!.wake();
    switch (s.mode) {
      case "start": begin(); return;
      case "tour": hush(); step(s.step + 1); return;
      case "asking": hush(); s.ear?.reset(); sounds.current!.signal("listen"); return;
      case "pick":
        if (isFree() && s.ear && opensFolders() && !s.single) { pickFolder(); return; }
        hush(); s.muted = true; picker.current!.click(); return;
      case "listening": if (s.ear) s.ear.finish(); else ears.current?.finish(); return;
      case "thinking": return;
      case "working": say({ id: "busy" }); return;
      case "save": save(); return;
      case "play": hush(); play(); return;
      default:
        if (!isFree()) { hear(); return; }
        // A tap hushes Saathi, or wakes the microphone after a rest.
        hush();
        if (s.mode === "playing") go("talk");
        arm().then((yes) => { if (yes) sounds.current!.signal("listen"); else { s.free = false; setFree(false); hear(); } });
    }
  }
  function stop() {
    control.current?.abort(); control.current = null; ears.current?.drop(); ears.current = null; now.current.asked = null; now.current.ear?.reset();
    hush(); sounds.current!.rest(); sounds.current!.wake();
    go(home());
    say({ id: "stopped" });
  }
  function listenWhen(next: "free" | "tap") {
    const s = now.current;
    s.free = next === "free"; setFree(s.free);
    try { localStorage.setItem("saathi-listens", next); } catch { /* It lasts for this visit. */ }
    if (!s.free) { if (s.mode === "listening") go(home()); shut(); s.waking = false; }
    else if (s.mode !== "start") arm().then((yes) => { if (!yes) { s.free = false; setFree(false); say({ id: "micBlocked" }); } });
  }

  // The orb moves with Saathi's own voice too.
  useEffect(() => { const id = setInterval(() => { if (!document.hidden) sun.current?.style.setProperty("--said", (sounds.current?.level() ?? 0).toFixed(2)); }, 70); return () => clearInterval(id); }, []);

  const busy = mode === "working" || mode === "thinking", html = languages[language].html;
  return (
    <div className="saathi" data-mode={mode} data-tour={touring || undefined}>
      <h1 className="hidden">Saathi, the voice guide</h1>
      <div className="s-stage">
        <button ref={button} type="button" className="s-tap" aria-label={taps[mode].name} aria-describedby={mode === "start" ? "s-hint" : undefined} onClick={tap}>
          <span aria-hidden="true">{mode === "talk" && awake ? "Just talk" : mode === "pick" && awake && opensFolders() && !now.current.single ? "Tap to show your videos" : taps[mode].shown}</span>
        </button>
        <span className="s-orb" ref={sun} aria-hidden="true" style={{ "--part": part } as CSSProperties}><i /></span>
        {mode === "asking" && <div className="s-tongues">{languageCodes.map((l) => <button key={l} type="button" lang={languages[l].html} onClick={() => { now.current.ear?.reset(); chosen(l); }}>{languages[l].own}</button>)}</div>}
        {film && <video ref={video} src={film.url} playsInline preload="auto" hidden={mode !== "playing"} aria-hidden="true" tabIndex={-1} onEnded={() => { if (now.current.mode === "playing") { go("talk"); say({ id: "after" }); } }} />}
        {awake && <p className="s-ear" aria-hidden="true">Microphone on. Nothing is sent until you speak.</p>}
        <div className="s-words" aria-hidden="true">
          {heard && <p className="s-heard">{heard}</p>}
          <p className="s-said" lang={mode === "start" ? "en" : html}>{mode === "start" ? "Saathi tells you what your video shows" : said}</p>
        </div>
      </div>
      <p className="hidden" id="s-hint">Saathi speaks to you, and you answer by talking. Videos of up to {longest} seconds.</p>
      <p className="hidden" aria-live="assertive" lang={html}>{live}</p>
      <input ref={picker} type="file" accept="video/*" multiple hidden aria-label="Your video"
        onChange={(e) => {
          const files = [...e.target.files ?? []]; e.target.value = ""; now.current.muted = false; button.current?.focus();
          if (files.length > 1) { put(shelfOf(files)); list(0); } else if (files[0]) open(files[0]);
        }} />

      <div className="s-more">
        <div className="s-row">
          <button type="button" className="tool" disabled={mode === "start" || busy || mode === "listening"} onClick={() => { sounds.current!.wake(); say(...now.current.last); }}><Icon name="sound" />Say it again</button>
          <button type="button" className="tool" disabled={mode === "start"} onClick={stop}><Icon name="stop" solid />Stop</button>
          {shelf && opensFolders() && <button type="button" className="tool" disabled={busy || mode === "listening"} onClick={() => { sounds.current!.wake(); pickFolder(); }}><Icon name="film" />Use another folder</button>}
          <Pick label="Language" value={language} options={tongues} onChange={(l) => { speakIn(l); if (now.current.mode !== "start" && !busy) { sounds.current!.wake(); say({ id: "language" }); } }} />
          {voice === "saathi" && <Pick label="Listens" value={free ? "free" : "tap"} options={[{ value: "free", name: "Hands-free" }, { value: "tap", name: "When I tap" }]} onChange={listenWhen} />}
          <Pick label="Who speaks" value={voice} options={[{ value: "saathi", name: "Saathi" }, { value: "reader", name: "My screen reader" }]} onChange={(v) => {
            setVoice(v); hush(); now.current.reader = v === "reader";
            // A screen reader's own voice would be heard as a request, so with one Saathi listens only after a tap.
            if (v === "reader") { if (now.current.mode === "listening") go(home()); shut(); now.current.waking = false; } else if (now.current.mode !== "start") arm();
            try { localStorage.setItem("saathi-voice", v); } catch { /* It lasts for this visit. */ }
          }} />
        </div>
        <form className="s-type" onSubmit={(e) => { e.preventDefault(); const text = typed.trim(); if (!text || busy) return; sounds.current!.wake(); hush(); setTyped(""); understand({ typed: text }); }}>
          <label htmlFor="s-typed">Or type it</label>
          <input id="s-typed" type="text" value={typed} maxLength={300} autoComplete="off" disabled={!["talk", "pick", "tour", "play", "playing", "save"].includes(mode)} onChange={(e) => setTyped(e.target.value)} />
          <button type="submit" className="button light" disabled={!typed.trim()}>Send</button>
        </form>
        <p className="aside">Saathi is an AI voice and can make mistakes. Your video stays on your device. What you say, the names of the videos Saathi lists, and the video&rsquo;s sound and a few small stills go to Sarvam, and Prabhav doesn&rsquo;t keep them. <Link href="/describe">Use the page with all the controls</Link></p>
      </div>
    </div>
  );
}

/** A video sent here with the phone's own Share button. The worker put it aside on this device. */
async function takeShared(): Promise<File | null> {
  history.replaceState(null, "", "/saathi");
  const shelf = await caches.open("saathi-shared"), kept = await shelf.match("/saathi/shared-video");
  if (!kept) return null;
  await shelf.delete("/saathi/shared-video");
  const blob = await kept.blob();
  return new File([blob], decodeURIComponent(kept.headers.get("X-Name") ?? "Video"), { type: blob.type });
}

async function inText(wav: Blob): Promise<string> {
  const bytes = new Uint8Array(await wav.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}
/** True when the browser won't ask about the microphone again. */
const micAllowed = () => navigator.permissions?.query({ name: "microphone" as PermissionName }).then((p) => p.state === "granted", () => false) ?? Promise.resolve(false);
