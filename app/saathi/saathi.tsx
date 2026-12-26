"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { sourceAt, type Plan } from "../../lib/describe.ts";
import { batches, longest } from "../../lib/revoice.ts";
import type { Wish } from "../../lib/saathi.ts";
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
import { listen, type Ears } from "./ears.ts";
import phrases from "./phrases.json";
import { speaker } from "./sounds.ts";

type Phrase = keyof (typeof phrases)["en-IN"];
type Say = { id: Phrase } | { text: string } | { clip: { sound: Float32Array; hz: number }; text: string };
/** What a tap does now. There is only ever one answer. */
type Mode = "start" | "pick" | "talk" | "listening" | "thinking" | "working" | "save" | "play" | "playing";
type Work = { cues: Cue[]; summary: string; language: Language };
type Made = { url: string; file: File; plan: Plan };

/** Said by the button itself. "Talk" stays the same while it listens, so a screen reader doesn't talk into the recording. */
const taps: Record<Mode, { name: string; shown: string }> = {
  start: { name: "Start Saathi, the voice guide", shown: "Tap anywhere to start" },
  pick: { name: "Choose a video", shown: "Tap to choose a video" },
  talk: { name: "Talk to Saathi", shown: "Tap to talk" },
  listening: { name: "Talk to Saathi", shown: "Listening" },
  thinking: { name: "Talk to Saathi", shown: "One moment" },
  working: { name: "Saathi is working", shown: "Working" },
  save: { name: "Save your video", shown: "Tap to save" },
  play: { name: "Play your video", shown: "Tap to play" },
  playing: { name: "Pause and talk to Saathi", shown: "Tap to pause and talk" },
};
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

  const button = useRef<HTMLButtonElement>(null), picker = useRef<HTMLInputElement>(null), video = useRef<HTMLVideoElement>(null), sun = useRef<HTMLSpanElement>(null);
  const sounds = useRef<ReturnType<typeof speaker> | null>(null), ears = useRef<Ears | null>(null), control = useRef<AbortController | null>(null);
  // The conversation runs across many waits, so it reads what is true now from here and not from an old render.
  const now = useRef({ mode: "start" as Mode, language: "hi-IN" as Language, reader: false, follow: true, turn: 0, last: [] as Say[], source: null as Source | null, sound: null as Heard | null, work: null as Work | null, made: null as Made | null, past: [] as (Work | null)[], at: -1, shared: null as File | null });

  const go = (next: Mode) => { now.current.mode = next; setShown(next); };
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
      setLanguage(s.language); setVoice(s.reader ? "reader" : "saathi");
    } catch { /* Private windows may refuse storage. The choices then last for this visit. */ }
    button.current?.focus({ preventScroll: true });
    // React has no event for closing the picker without a choice, and silence there would leave someone lost.
    const files = picker.current, cancelled = () => { button.current?.focus(); say({ id: "cancelled" }); };
    files?.addEventListener("cancel", cancelled);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/saathi-worker.js", { scope: "/saathi" }).catch(() => {});
    if (new URLSearchParams(location.search).has("shared")) takeShared().then((file) => { s.shared = file; }).catch(() => {});
    return () => { files?.removeEventListener("cancel", cancelled); control.current?.abort(); ears.current?.drop(); sounds.current?.close(); s.source?.close(); if (s.made) URL.revokeObjectURL(s.made.url); s.turn = -1; };
  }, []);

  /** Says these one after another. False when a tap or something newer cut in. */
  async function say(...list: Say[]): Promise<boolean> {
    const s = now.current, mine = ++s.turn, lang = s.language, words = list.map((x) => "id" in x ? wordsFor(x.id, lang) : x.text).join(" ");
    if (list.length) s.last = list;
    sounds.current!.stop();
    setSaid(words);
    if (s.reader) { setLive(""); await new Promise((r) => setTimeout(r, 60)); if (mine === s.turn) setLive(words); return mine === s.turn; }
    for (const x of list) {
      try {
        const buffers = "id" in x ? [await sounds.current!.load(`/saathi/${lang.slice(0, 2)}/${x.id}.mp3`)]
          : "clip" in x ? [sounds.current!.of(x.clip.sound, x.clip.hz)]
          : (await Promise.all(pieces(x.text).map((group) => voiced(group.map((g) => ({ ...g, emotion: "warm" as const })), lang, "woman", cast(lang).voice)))).flat().map((c) => sounds.current!.of(c.sound, c.hz));
        for (const b of buffers) { if (mine !== s.turn || !await sounds.current!.play(b)) return false; }
      } catch {
        // The voice failed. The words still reach a screen reader.
        if (mine === s.turn) setLive("id" in x ? wordsFor(x.id, lang) : x.text);
      }
      if (mine !== s.turn) return false;
    }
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
    const after = (): Mode => now.current.source ? "talk" : "pick";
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
      catch { if (!signal.aborted) { go("pick"); say({ id: "cantOpen" }); } return; }
      if (signal.aborted) { next.close(); return; }
      s.source?.close();
      if (s.made) URL.revokeObjectURL(s.made.url);
      Object.assign(s, { source: next, sound: null, work: null, made: null, past: [], at: next.seconds / 2 });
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

  async function act(wish: Wish) {
    const s = now.current;
    if (wish.deed === "language") { speakIn(wish.language); go("talk"); say({ id: "language" }, { id: s.source ? "chosen" : "welcome" }); if (!s.source) go("pick"); return; }
    if (wish.language !== s.language) speakIn(wish.language);
    const work = s.work?.language === s.language ? s.work : null, cues = work?.cues ?? [];
    const none = () => { go("talk"); say({ id: "nothingYet" }); };
    switch (wish.deed) {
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
      case "remove": change(cues.filter((_, i) => i !== wish.line)); return;
      case "add": if (work) change([...cues, { id: newId(), at: wish.at, text: wish.text, english: wish.english, sure: true }]); else none(); return;
      case "undo": {
        const before = s.past.at(-1);
        if (!before) { go("talk"); say({ id: "noUndo" }); return; }
        during(async (signal) => { say({ id: "changed" }); await finish(before, signal, true); });
        return;
      }
      case "summary": if (work) { go("talk"); say({ text: work.summary }); } else none(); return;
      case "save": if (s.made) { go("save"); say({ id: "saveTap" }); } else none(); return;
      case "another": go("pick"); say({ id: "another" }); return;
      case "repeat": go("talk"); say(...s.last); return;
      case "stop": go("talk"); say({ id: "stopped" }); return;
      default: go("talk"); say({ id: wish.deed === "help" ? "help" : "unclear" });
    }
  }

  async function understand(request: { sound: string } | { typed: string }) {
    const s = now.current;
    go("thinking");
    const mine = new AbortController();
    control.current = mine;
    // The original moment that is on screen, also when the finished video is the one playing.
    const v = video.current;
    if (v && s.made && v.currentTime > 0.1) s.at = sourceAt(s.made.plan, v.currentTime);
    try {
      const lines = s.work?.language === s.language ? s.work.cues.map(({ at, text }) => ({ at, text })) : [];
      const wish = await send<Wish>("/api/saathi", json({ ...request, language: s.language, follow: s.follow, seconds: s.source!.seconds, at: s.at, lines }, mine.signal));
      if (mine.signal.aborted) return;
      setHeard(wish.heard);
      await act(wish);
    } catch (error) {
      if (mine.signal.aborted) return;
      go("talk"); setHeard(explain(error));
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
        const bytes = new Uint8Array(await wav.arrayBuffer());
        let text = "";
        for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
        understand({ sound: btoa(text) });
      });
      if (s.mode !== "listening") mine.drop(); else ears.current = mine;
    } catch { go("talk"); say({ id: "micBlocked" }); }
  }

  /** Files can only be saved or shared by a real tap, so this runs straight from one. */
  async function save() {
    const { file, url } = now.current.made!;
    go("talk");
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      hush();
      try { await navigator.share({ files: [file] }); say({ id: "after" }); return; }
      catch (error) { if (error instanceof Error && error.name === "AbortError") { say({ id: "after" }); return; } }
    }
    Object.assign(document.createElement("a"), { href: url, download: file.name }).click();
    say({ id: "saved" });
  }

  function tap() {
    const s = now.current;
    sounds.current!.wake();
    switch (s.mode) {
      case "start":
        if (s.shared) { const file = s.shared; s.shared = null; open(file); }
        else { go("pick"); say({ id: "welcome" }); }
        return;
      case "pick": hush(); picker.current!.click(); return;
      case "listening": ears.current?.finish(); return;
      case "thinking": return;
      case "working": say({ id: "busy" }); return;
      case "save": save(); return;
      case "play": hush(); play(); return;
      default: hear();
    }
  }
  function stop() {
    control.current?.abort(); control.current = null; ears.current?.drop(); ears.current = null;
    hush(); sounds.current!.rest(); sounds.current!.wake();
    go(now.current.source ? "talk" : "pick");
    say({ id: "stopped" });
  }

  const busy = mode === "working" || mode === "thinking", html = languages[language].html;
  return (
    <div className="saathi" data-mode={mode}>
      <h1 className="hidden">Saathi, the voice guide</h1>
      <div className="s-stage">
        <button ref={button} type="button" className="s-tap" aria-label={taps[mode].name} aria-describedby={mode === "start" ? "s-hint" : undefined} onClick={tap}>
          <span aria-hidden="true">{taps[mode].shown}</span>
        </button>
        <span className="s-sun" ref={sun} aria-hidden="true" style={{ "--part": part } as CSSProperties} />
        {film && <video ref={video} src={film.url} playsInline preload="auto" hidden={mode !== "playing"} aria-hidden="true" tabIndex={-1} onEnded={() => { if (now.current.mode === "playing") { go("talk"); say({ id: "after" }); } }} />}
        <div className="s-words" aria-hidden="true">
          {heard && <p className="s-heard">{heard}</p>}
          <p className="s-said" lang={mode === "start" ? "en" : html}>{mode === "start" ? "Saathi tells you what your video shows" : said}</p>
        </div>
      </div>
      <p className="hidden" id="s-hint">Saathi speaks to you, and you answer by talking. Videos of up to {longest} seconds.</p>
      <p className="hidden" aria-live="assertive" lang={html}>{live}</p>
      <input ref={picker} type="file" accept="video/*" hidden aria-label="Your video"
        onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; button.current?.focus(); if (file) open(file); }} />

      <div className="s-more">
        <div className="s-row">
          <button type="button" className="tool" disabled={mode === "start" || busy || mode === "listening"} onClick={() => { sounds.current!.wake(); say(...now.current.last); }}><Icon name="sound" />Say it again</button>
          <button type="button" className="tool" disabled={mode === "start"} onClick={stop}><Icon name="stop" solid />Stop</button>
          <Pick label="Language" value={language} options={tongues} onChange={(l) => { speakIn(l); if (now.current.mode !== "start" && !busy) { sounds.current!.wake(); say({ id: "language" }); } }} />
          <Pick label="Who speaks" value={voice} options={[{ value: "saathi", name: "Saathi" }, { value: "reader", name: "My screen reader" }]} onChange={(v) => {
            setVoice(v); hush(); now.current.reader = v === "reader";
            try { localStorage.setItem("saathi-voice", v); } catch { /* It lasts for this visit. */ }
          }} />
        </div>
        <form className="s-type" onSubmit={(e) => { e.preventDefault(); const text = typed.trim(); if (!text || busy || !now.current.source) return; sounds.current!.wake(); hush(); setTyped(""); understand({ typed: text }); }}>
          <label htmlFor="s-typed">Or type it</label>
          <input id="s-typed" type="text" value={typed} maxLength={300} autoComplete="off" disabled={!["talk", "play", "playing", "save"].includes(mode)} onChange={(e) => setTyped(e.target.value)} />
          <button type="submit" className="button light" disabled={!typed.trim()}>Send</button>
        </form>
        <p className="aside">Saathi is an AI voice and can make mistakes. Your video stays on your device. What you say, its sound and a few small stills go to Sarvam, and Prabhav doesn&rsquo;t keep them. <Link href="/describe">Use the page with all the controls</Link></p>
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
