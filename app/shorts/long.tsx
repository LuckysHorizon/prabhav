"use client";

import { useEffect, useRef, useState } from "react";
import { letterings, type Lettering } from "../../lib/editor.ts";
import { lengthOf, longest, longestListen, shortest, type Moment } from "../../lib/moments.ts";
import { captionOnly, languages, type CaptionOnly, type Language } from "../../lib/types.ts";
import { filmOf } from "../editor/engine.ts";
import { json, send } from "../editor/jobs.ts";
import { Captions, leave, useCarried, useLeave, WhatNext } from "../finish.tsx";
import { readWork } from "../editor/store.ts";
import { letters } from "../looks/letters.ts";
import { captionTongues, Pick, tongues } from "../pick.tsx";
import { shoot } from "../studio/film.ts";
import { Icon } from "../studio/icons.tsx";
import { quiet } from "../studio/record.ts";
import { explain } from "../studio/stream.ts";
import { buildShort, listen, lookAt, openLong, sendToEditor, slide, spanOf, unheard, type Frame, type Heard, type Long as Video, type Made, type Wish } from "./long.ts";
import { ShortsShow } from "../show/show.tsx";

type Card = Moment & { id: string; frame: Frame; still: string };
type Result = { url: string; file: File; of: string; made: Made; span: { from: number; to: number } };
type Doing = { id: string; what: "voice" | "video" | "editor"; part: number };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const about = (s: number) => s < 90 ? `${Math.round(s)} seconds` : `${Math.round(s / 60)} minutes`;
/** Listening is priced by the hour. */
const price = (s: number) => (s / 3600) * 30;
const count = ["No", "One", "Two", "Three", "Four", "Five"];

export function Long() {
  const [video, setVideo] = useState<Video | null>(null);
  const [from, setFrom] = useState(0);
  const [opening, setOpening] = useState(false);
  const [over, setOver] = useState(false);
  const [stage, setStage] = useState<"" | "listening" | "finding" | "framing">("");
  const [done, setDone] = useState(0);
  const [heard, setHeard] = useState<Heard | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [wish, setWish] = useState<Wish>({ voice: "original", captions: "", letters: "highlight" });
  const [results, setResults] = useState<Record<string, Result>>({});
  const [doing, setDoing] = useState<Doing | null>(null);
  const [playing, setPlaying] = useState("");
  const [asking, setAsking] = useState("");
  const [problem, setProblem] = useState<{ at: string; text: string } | null>(null);

  const picker = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<AbortController | null>(null);
  const latest = useRef({ video, results });
  latest.current = { video, results };

  const to = video ? Math.min(video.seconds, from + longestListen) : 0, busy = stage !== "" || doing !== null;
  const fail = (at: string, error: unknown) => { if (!(error instanceof Error && error.name === "AbortError")) setProblem({ at, text: explain(error) }); };
  const says = (at: string) => problem?.at === at && <p className="problem" role="alert">{problem.text}</p>;

  function drop(list: Record<string, Result>) { for (const r of Object.values(list)) URL.revokeObjectURL(r.url); }
  function shut(v: Video | null) { if (v) { v.close(); URL.revokeObjectURL(v.url); } }
  useEffect(() => () => { control.current?.abort(); shut(latest.current.video); drop(latest.current.results); }, []);

  async function open(file: File | undefined) {
    if (!file || busy) return;
    setProblem(null); setOpening(true);
    try {
      const next = await openLong(file);
      shut(video); drop(results);
      setVideo(next); setFrom(0); setHeard(null); setCards([]); setResults({}); setPlaying("");
    } catch (error) { fail("video", error); }
    finally { setOpening(false); }
  }
  useCarried(open, "long-carried", "#long");
  async function sample() {
    setProblem(null); setOpening(true);
    try {
      const response = await fetch("/samples/long-talk.mp4");
      if (!response.ok) throw new Error("The sample didn't load. Check your connection and try again.");
      await open(new File([await response.blob()], "Tea stall talk, AI voice.mp4", { type: "video/mp4", lastModified: 0 }));
    } catch (error) { fail("video", error); setOpening(false); }
  }

  async function find() {
    if (!video || busy) return;
    const mine = control.current = new AbortController();
    setProblem(null); setPlaying(""); setDone(0); setStage("listening");
    try {
      const words = await listen(video, from, to, (s) => setDone((n) => n + s), mine.signal);
      setStage("finding");
      const { moments } = await send<{ moments: Moment[] }>("/api/moments", json({ lines: words.lines }, mine.signal));
      setStage("framing");
      const next: Card[] = [];
      for (const [n, m] of moments.entries()) {
        const span = spanOf(words.lines, m, video.seconds);
        next.push({ ...m, id: `${Date.now()}-${n}`, ...await lookAt(video, span.from, span.to) });
        mine.signal.throwIfAborted();
      }
      drop(results);
      setHeard(words); setResults({}); setCards(next);
      requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView({ block: "start" }); });
    } catch (error) { fail("find", error); }
    finally { setStage(""); }
  }

  const edit = (id: string, next: Partial<Card>) => { setPlaying(""); setCards((all) => all.map((c) => c.id === id ? { ...c, ...next } : c)); };
  /** Everything that decides what the finished Short looks and sounds like. */
  const nameOf = (c: Card) => JSON.stringify([c.first, c.last, c.title, c.frame, wish]);

  async function make(list: Card[]) {
    if (!video || !heard || busy) return;
    const mine = control.current = new AbortController();
    setProblem(null); setPlaying(""); setAsking(""); quiet();
    for (const c of list) {
      try {
        setDoing({ id: c.id, what: "voice", part: 0 });
        const span = spanOf(heard.lines, c, video.seconds), made = await buildShort(video, heard, span, c.title.trim(), c.frame, wish, mine.signal);
        setDoing({ id: c.id, what: "video", part: 0 });
        const film = await filmOf(made.project, made.library), screen = canvas.current!;
        screen.width = film.width; screen.height = film.height;
        const { blob, kind } = await shoot(film, screen, (part) => setDoing({ id: c.id, what: "video", part }), mine.signal);
        const file = new File([blob], `${c.title.trim().replace(/[\\/:*?"<>|]+/g, "") || "prabhav-short"}.${kind}`, { type: blob.type });
        setResults((all) => { if (all[c.id]) URL.revokeObjectURL(all[c.id].url); return { ...all, [c.id]: { url: URL.createObjectURL(file), file, of: nameOf(c), made, span } }; });
      } catch (error) { fail(c.id, error); break; }
    }
    setDoing(null);
  }

  async function edited(c: Card, sure: boolean) {
    const result = results[c.id];
    if (!video || !result || busy) return;
    setProblem(null);
    try {
      if (!sure && (await readWork().catch(() => undefined))?.project.clips.length) { setAsking(c.id); return; }
      const mine = control.current = new AbortController();
      setAsking(""); setDoing({ id: c.id, what: "editor", part: 0 });
      await sendToEditor(video, result.span, result.made, mine.signal);
      leave("/editor");
    } catch (error) { fail(c.id, error); setDoing(null); }
  }

  useLeave(Object.values(results).at(-1)?.url ?? (cards.length || (video && !video.file.name.startsWith("Tea stall")) ? "moments" : undefined));
  const cost = video ? price(unheard(video, from, to)) : 0;
  const lang = heard?.language, spoken = lang && lang in languages ? languages[lang as Language] : lang && lang in captionOnly ? captionOnly[lang as CaptionOnly] : null;
  const wide = video ? video.width / video.height > 0.62 : false;

  return (
    <>
      <div className="opening">
        <h1>One long video. Its best moments, as Shorts.</h1>
        <p>Sarvam listens and picks the parts that stand on their own. You choose, and your browser cuts, frames and captions them.</p>
      </div>
      <ShortsShow />

      <div className="frame maker">
        <div className="composer">
          <section aria-labelledby="long-title" className="step" data-over={over || undefined}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); open(e.dataTransfer.files[0]); }}>
            <h2 id="long-title">Your video</h2>
            <p className="aside">A talk, a podcast, a lesson or an interview. The video stays on your device. Only the sound of the part you choose goes to Sarvam.</p>
            {video && (
              <div className="long-file">
                <video key={video.url} src={video.url} preload="metadata" muted playsInline controls aria-label={`Your video, ${video.file.name}`} />
                <div>
                  <p className="clip-name" title={video.file.name}>{video.file.name}</p>
                  <p className="aside">{about(video.seconds)}</p>
                  {video.seconds > longestListen && (
                    <label className="long-from">
                      <span>Listen to {clock(from)} to {clock(to)}</span>
                      <input type="range" min={0} max={Math.floor(video.seconds - longestListen)} step={15} value={from} disabled={busy} onChange={(e) => setFrom(Number(e.target.value))} aria-valuetext={`From ${clock(from)} to ${clock(to)}`} />
                      <small>Up to {longestListen / 60} minutes at a time</small>
                    </label>
                  )}
                </div>
              </div>
            )}
            <input ref={picker} type="file" accept="video/*,.mkv" hidden onChange={(e) => { open(e.target.files?.[0]); e.target.value = ""; }} />
            <div className="controls">
              {!video && <p className="drop-say"><span><Icon name="film" /></span>Drag your video here, or</p>}
              {video && <button type="button" className="button" aria-disabled={busy} onClick={find}>{stage ? "Working…" : cards.length ? "Look again" : "Find the moments"}</button>}
              <button type="button" className={video ? "tool" : "button first"} disabled={busy || opening} onClick={() => picker.current?.click()}>{video ? "Choose another" : <><Icon name="add" />Choose a video</>}</button>
              {!video && <button type="button" className="tool" data-sample disabled={busy || opening} onClick={sample}>Try our sample talk</button>}
            </div>
            <p className="message" role="status">
              {opening ? "Opening your video…" : stage === "listening" ? `Listening. ${clock(done)} of ${clock(to - from)} heard.` : stage === "finding" ? "Reading every sentence and picking the best parts…" : stage === "framing" ? "Finding who is speaking in each one…"
                : video ? cost < 0.01 ? "This part has been heard already, so looking again costs almost nothing." : `Listening costs about ₹${cost.toFixed(2)}.` : ""}
            </p>
            {stage && <div className="long-wait"><progress value={stage === "listening" ? done : undefined} max={to - from} aria-label="Finding the moments" /><button type="button" className="tool" onClick={() => control.current?.abort()}><Icon name="stop" solid />Stop</button></div>}
            {says("video")}{says("find")}
          </section>
        </div>
      </div>

      {heard && cards.length > 0 && video && (
        <section className="finished moments" aria-labelledby="moments-title">
          <h2 id="moments-title" ref={heading} tabIndex={-1}>{count[cards.length]} {cards.length === 1 ? "moment" : "moments"} worth sharing</h2>
          <p className="message">{cards.length > 1 ? "Best first. " : ""}Set these once for all of them{spoken ? `. The video is in ${spoken.name}` : ""}.</p>
          <div className="setup">
            <Pick<Language | "original"> label="Voice" value={wish.voice} disabled={busy} onChange={(voice) => setWish({ ...wish, voice })} options={[{ value: "original", name: "The original voice" }, ...tongues.map((t) => ({ ...t, group: "A new AI voice in" }))]} />
            <Pick label="Captions" value={wish.captions} disabled={busy} onChange={(captions) => setWish({ ...wish, captions })} options={captionTongues} />
            <Pick<Lettering> label="Style" hint="Caption style" value={wish.letters} disabled={busy} onChange={(l) => setWish({ ...wish, letters: l })} options={letterings.map((l) => ({ value: l, name: letters[l].name }))} />
            {cards.length > 1 && <button type="button" className="button go" aria-disabled={busy} onClick={() => make(cards.filter((c) => results[c.id]?.of !== nameOf(c)))}>Make all {cards.length}</button>}
          </div>
          <ol>
            {cards.map((c) => {
              const span = spanOf(heard.lines, c, video.seconds), result = results[c.id], fresh = result?.of === nameOf(c), mine = doing?.id === c.id ? doing : null;
              const at = `${slide(video, c.frame.centre) * 100}% 50%`, fits = (a: number, b: number) => a >= 0 && b < heard.lines.length && a <= b && lengthOf(heard.lines, { first: a, last: b }) >= shortest && lengthOf(heard.lines, { first: a, last: b }) <= longest;
              const move = (a: number, b: number, label: string, text: string) => <button type="button" className="tool" disabled={busy || !fits(a, b)} aria-label={label} onClick={() => edit(c.id, { first: a, last: b })}>{text}</button>;
              const said = heard.lines.slice(c.first, c.last + 1).map((l) => l.text), html = spoken?.html;
              return (
                <li key={c.id} aria-label={c.title || `Moment at ${clock(span.from)}`}>
                  <div className="moment-screen" data-whole={c.frame.whole || undefined}>
                    {c.frame.whole && !fresh && <img className="moment-fill" src={c.still} alt="" />}
                    {mine?.what === "video" ? null
                      : fresh ? <video key={result.url} src={result.url} controls playsInline aria-label={`Finished Short: ${c.title}`} />
                      : playing === c.id ? <video src={video.url} autoPlay playsInline style={{ objectPosition: at }} aria-label="This moment in your video"
                          onLoadedMetadata={(e) => { e.currentTarget.currentTime = video.first + span.from; }} onTimeUpdate={(e) => { if (e.currentTarget.currentTime >= video.first + span.to) { e.currentTarget.pause(); setPlaying(""); } }} />
                      : <img src={c.still} alt="" style={{ objectPosition: at }} />}
                    {mine?.what === "voice" && <span className="working" aria-hidden="true" />}
                    {!mine && !fresh && <button type="button" className="moment-play" disabled={busy} aria-label={playing === c.id ? "Stop" : "Play this moment"} onClick={() => { quiet(); setPlaying(playing === c.id ? "" : c.id); }}><Icon name={playing === c.id ? "stop" : "play"} solid /></button>}
                    {mine?.what === "video" && <Mirror from={canvas} />}
                  </div>
                  <div className="moment">
                    <p className="moment-why">{c.why}</p>
                    <label className="field"><span>Title on screen</span><input type="text" lang={html} value={c.title} maxLength={60} disabled={busy} placeholder="No title" onChange={(e) => edit(c.id, { title: e.target.value })} /></label>
                    <blockquote lang={html} tabIndex={0} aria-label="What is said"><p><strong>{said[0]}</strong> {said.slice(1).join(" ")}</p></blockquote>
                    <div className="moment-cut" role="group" aria-label="Length">
                      <p>{clock(span.from)} to {clock(span.to)}, <strong>{Math.round(span.to - span.from)} seconds</strong></p>
                      <span>Start {move(c.first - 1, c.last, "Start one sentence earlier", "Earlier")}{move(c.first + 1, c.last, "Start one sentence later", "Later")}</span>
                      <span>End {move(c.first, c.last - 1, "End one sentence earlier", "Earlier")}{move(c.first, c.last + 1, "End one sentence later", "Later")}</span>
                    </div>
                    {wide && (
                      <div className="moment-frame">
                        <Pick label="Frame" hint="How the picture is framed" value={c.frame.whole ? "whole" : "close"} disabled={busy} onChange={(v) => edit(c.id, { frame: { ...c.frame, whole: v === "whole" } })} options={[{ value: "close", name: "Close up" }, { value: "whole", name: "Whole picture" }]} />
                        {!c.frame.whole && <input type="range" min={0} max={1} step={0.01} value={c.frame.centre} disabled={busy} aria-label="Move the frame left or right" onChange={(e) => edit(c.id, { frame: { ...c.frame, centre: Number(e.target.value) } })} />}
                      </div>
                    )}
                    <p className="message" role="status">{mine?.what === "voice" ? wish.voice === "original" ? "Writing the captions…" : "Performing the new voice…" : mine?.what === "video" ? "Making the video on your device. Keep this page open." : mine?.what === "editor" ? "Cutting it out for the editor…" : ""}</p>
                    {mine && <progress value={mine.what === "video" ? mine.part : undefined} max={1} aria-label="Making this Short" />}
                    <div className="controls">
                      {mine ? <button type="button" className="tool" onClick={() => control.current?.abort()}><Icon name="stop" solid />Stop</button> : asking === c.id ? (
                        <>
                          <p className="aside">The editor already has a project. This Short would replace it.</p>
                          <button type="button" className="button" onClick={() => edited(c, true)}>Replace it</button>
                          <button type="button" className="tool" onClick={() => setAsking("")}>Keep it</button>
                        </>
                      ) : (
                        <>
                          {fresh ? <a className="button" href={result.url} download={result.file.name}>Download</a> : <button type="button" className="button" aria-disabled={busy} onClick={() => make([c])}>{result ? "Make it again" : "Make this Short"}</button>}
                          {fresh && <button type="button" className="button light" disabled={busy} onClick={() => edited(c, false)}>Open in the editor</button>}
                          {fresh && <Captions cues={result.made.project.texts.filter((t) => t.role === "caption").map((t) => ({ from: t.start, to: t.start + t.length, text: t.text }))} video={result.file.name} />}
                          <button type="button" className="tool" disabled={busy} onClick={() => { setPlaying(""); setCards(cards.filter((x) => x.id !== c.id)); heading.current?.focus({ preventScroll: true }); }}>Skip it</button>
                        </>
                      )}
                    </div>
                    {fresh && !busy && asking !== c.id && <WhatNext file={result.file} here="shorts" edits={false} />}
                    {says(c.id)}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      <canvas ref={canvas} hidden />
    </>
  );
}

/** Shows the frames being made, small, where the finished Short will be. */
function Mirror({ from }: { from: React.RefObject<HTMLCanvasElement | null> }) {
  const view = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let next = 0;
    const paint = () => {
      const c = view.current, source = from.current;
      if (c && source?.width) c.getContext("2d")!.drawImage(source, 0, 0, c.width, c.height);
      next = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(next);
  }, [from]);
  return <canvas ref={view} width={360} height={640} role="img" aria-label="Your Short, being made" />;
}
