"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { needs, type AccessEvent, type AccessInput, type Call, type Need, type Report, type State, type Tool } from "../../lib/access.ts";
import { useCarried, useLeave, WhatNext } from "../finish.tsx";
import { longest } from "../../lib/revoice.ts";
import { openVideo, type Source } from "../revoice/video.ts";
import { Ring } from "../studio/extras.tsx";
import { Icon } from "../studio/icons.tsx";
import { quiet, takeOver } from "../studio/record.ts";
import { explain, follow } from "../studio/stream.ts";
import { use, type Bench, type Made } from "./tools.ts";
import { AccessShow } from "../show/show.tsx";

type Entry =
  | { id: number; kind: "you" | "agent"; text: string }
  | { id: number; kind: "job"; tool: Tool; state: "on" | "done" | "failed" }
  | { id: number; kind: "ask"; text: string; choices: string[]; answer: string };

/** What each tool is called on screen, while it runs and after. Showing the report and asking are seen on their own. */
const jobs: Partial<Record<Tool, [string, string]>> = {
  listen: ["Listening to what’s said", "Listened to what’s said"],
  look: ["Looking at the picture", "Looked at the picture"],
  look_closer: ["Looking closely at one moment", "Looked closely at one moment"],
  check_flashes: ["Measuring flashes", "Measured flashes"],
  write_captions: ["Writing the captions", "Wrote the captions"],
  record_descriptions: ["Recording the descriptions", "Recorded the descriptions"],
  make_video: ["Making your new video", "Made your new video"],
};
const who: Record<Need, string> = { hear: "Someone who can’t hear it", see: "Someone who can’t see it", flash: "Someone harmed by flashing" };
const words: Record<State, string> = { good: "Works", missing: "Needs something", fixed: "Fixed", left: "Left as it is" };
const wishes = ["Check it and tell me what’s missing", "Make it work for everyone", "My grandmother can’t hear. Add Telugu captions"];
const marks = { good: "done", fixed: "done", missing: "add", left: "less" } as const;
let count = 0;

export function Access() {
  const [source, setSource] = useState<Source | null>(null);
  const [opening, setOpening] = useState(false);
  const [wish, setWish] = useState("");
  const [log, setLog] = useState<Entry[]>([]);
  const [report, setReport] = useState<Report>({});
  const [made, setMade] = useState<Made | null>(null);
  const [part, setPart] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ at: "video" | "talk"; text: string } | null>(null);
  const [news, setNews] = useState("");
  const [over, setOver] = useState(false);

  const picker = useRef<HTMLInputElement>(null), box = useRef<HTMLTextAreaElement>(null), canvas = useRef<HTMLCanvasElement>(null), end = useRef<HTMLDivElement>(null);
  const bench = useRef<Bench | null>(null), session = useRef(""), control = useRef<AbortController | null>(null), answering = useRef<((text: string) => void) | null>(null);
  const waiting = log.at(-1)?.kind === "ask" && !(log.at(-1) as { answer: string }).answer;

  /** Ends the conversation on Sarvam too. It has to survive the page closing. */
  function forget() {
    if (session.current) fetch("/api/access", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ do: "end", session: session.current }) }).catch(() => {});
    session.current = "";
  }
  useEffect(() => {
    // A link from someone's own agent can fill in the request. It is only sent when the person presses Send.
    const asked = new URLSearchParams(location.hash.slice(1)).get("ask")?.trim().slice(0, 500);
    if (asked) { setWish(asked); history.replaceState(null, "", location.pathname); }
    addEventListener("pagehide", forget);
    return () => {
      removeEventListener("pagehide", forget); forget();
      control.current?.abort(); bench.current?.source.close(); quiet();
      if (bench.current?.made) URL.revokeObjectURL(bench.current.made.url);
    };
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [log.length, waiting]);

  async function add(file: File | undefined) {
    if (!file || busy || opening) return;
    setProblem(null); setOpening(true); quiet();
    try {
      const next = await openVideo(file);
      forget();
      if (bench.current) { bench.current.source.close(); if (bench.current.made) URL.revokeObjectURL(bench.current.made.url); }
      bench.current = { source: next, made: null, report: {} };
      setSource(next); setLog([]); setReport({}); setMade(null);
      setNews(`${file.name} is open. Now say what you need.`);
      requestAnimationFrame(() => box.current?.focus({ preventScroll: true }));
    } catch (error) { setProblem({ at: "video", text: explain(error) }); }
    finally { setOpening(false); }
  }
  useCarried(add);
  async function trySample() {
    setProblem(null); setOpening(true);
    let file: File | undefined;
    try {
      const response = await fetch("/samples/talk.mp4");
      if (!response.ok) throw new Error("The sample video didn't load. Check your connection and try again.");
      file = new File([await response.blob()], "Tea stall, Hindi AI voice.mp4", { type: "video/mp4" });
    } catch (error) { setProblem({ at: "video", text: explain(error) }); }
    setOpening(false);
    await add(file);
  }

  const put = (entry: Entry) => setLog((all) => [...all, entry]);
  const mark = (id: number, state: "done" | "failed") => setLog((all) => all.map((e) => e.id === id && e.kind === "job" ? { ...e, state } : e));
  /** Text comes a few letters at a time and joins the last thing the agent said. */
  const say = (text: string) => setLog((all) => {
    const last = all.at(-1);
    return last?.kind === "agent" ? [...all.slice(0, -1), { ...last, text: last.text + text }] : text.trim() ? [...all, { id: ++count, kind: "agent", text }] : all;
  });

  /** One step on Sarvam. It ends with tools to run here, or with the agent's last words. */
  async function step(body: AccessInput, signal: AbortSignal) {
    let asked: { calls: Call[]; request: string } | null = null, spoken = "";
    const response = await fetch("/api/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
    await follow<AccessEvent>(response, (event) => {
      if ("session" in event) session.current = event.session;
      else if ("say" in event) { spoken += event.say; say(event.say); }
      else if ("calls" in event) asked = event;
      else if ("limit" in event) setProblem({ at: "talk", text: "The agent has done as much as it can for one request. Ask it to go on." });
    });
    if (spoken.trim()) setNews(spoken.trim());
    return asked as { calls: Call[]; request: string } | null;
  }

  async function run(text: string) {
    const b = bench.current;
    if (!b) return;
    const mine = new AbortController(), { signal } = mine;
    control.current = mine;
    quiet(); setProblem(null); setBusy(true); setWish(""); put({ id: ++count, kind: "you", text });
    const hooks = {
      signal, canvas: canvas.current!, onReport: setReport, onPart: setPart,
      onMade(next: Made) { setMade(next); setNews("Your new video is ready."); },
      ask: (question: string, choices: string[]) => new Promise<string>((done, stop) => {
        const id = ++count;
        put({ id, kind: "ask", text: question, choices, answer: "" });
        setNews(`Question. ${question}`);
        // The question takes focus unless the person is busy typing.
        requestAnimationFrame(() => { if (!box.current?.value) document.getElementById(`ask${id}`)?.focus({ preventScroll: true }); });
        const finish = (answer: string) => { answering.current = null; setLog((all) => all.map((e) => e.id === id && e.kind === "ask" ? { ...e, answer } : e)); };
        answering.current = (answer) => { finish(answer); done(answer); };
        signal.addEventListener("abort", () => { finish("Stopped"); stop(new DOMException("Stopped", "AbortError")); }, { once: true });
      }),
    };
    try {
      const { source: s } = b;
      let next = await step(session.current ? { do: "say", session: session.current, text } : { do: "start", text, seconds: s.seconds, wide: s.width > s.height, sound: Boolean(s.sound) }, signal);
      while (next) {
        const results = [];
        for (const call of next.calls) {
          const id = ++count, shown = call.name in jobs;
          if (shown) { put({ id, kind: "job", tool: call.name as Tool, state: "on" }); setNews(jobs[call.name as Tool]![0]); }
          try {
            const result = await use(call, b, hooks);
            if (signal.aborted) return;
            results.push(result);
            if (shown) mark(id, result.failed ? "failed" : "done");
          } catch (error) { if (shown) mark(id, "failed"); throw error; }
        }
        next = await step({ do: "results", session: session.current, request: next.request, results }, signal);
      }
    } catch (error) {
      if (!signal.aborted) { console.error(error); setProblem({ at: "talk", text: explain(error) }); halt(); }
    } finally {
      if (control.current === mine) { control.current = null; setBusy(false); setPart(null); }
    }
  }
  /** Tells Sarvam to stop too, so the next message can start at once. */
  const halt = () => { if (session.current) fetch("/api/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ do: "stop", session: session.current }) }).catch(() => {}); };
  function stop() {
    control.current?.abort(); control.current = null; halt();
    setLog((all) => all.map((e) => e.kind === "job" && e.state === "on" ? { ...e, state: "failed" } : e));
    setBusy(false); setPart(null); setNews("Stopped");
    requestAnimationFrame(() => box.current?.focus({ preventScroll: true }));
  }

  function submit(event?: FormEvent, text = wish) {
    event?.preventDefault();
    const asked = text.trim();
    if (!source) { setProblem({ at: "video", text: "Add a video first." }); document.getElementById("add-video")?.focus(); return; }
    if (!asked) { setProblem({ at: "talk", text: "Say what you need first." }); box.current?.focus(); return; }
    if (answering.current) { setWish(""); answering.current(asked); return; }
    if (!busy) run(asked);
  }
  async function share() {
    try { await navigator.share({ files: [made!.video] }); kept(); }
    catch (error) { if (!(error instanceof Error && error.name === "AbortError")) setProblem({ at: "video", text: "Sharing didn't open. Download the video and share it from there." }); }
  }
  function save(file: File) {
    const url = URL.createObjectURL(file);
    Object.assign(document.createElement("a"), { href: url, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  const shape = source ? { aspectRatio: `${source.width} / ${source.height}` } : undefined, wide = source ? source.width > source.height : false;
  const kept = useLeave(made?.url ?? (log.length || wish.trim() || (source && !source.name.startsWith("Tea stall,")) ? "words" : undefined));
  const canShare = Boolean(made && navigator.canShare?.({ files: [made.video] }));

  return (
    <>
      <div className="opening">
        <h1>Make your video work for everyone</h1>
        <p id="hint">An agent checks it for people who can&rsquo;t hear it or can&rsquo;t see it, then adds what&rsquo;s missing.</p>
      </div>
      <AccessShow />
      <p className="hidden" role="status">{news}</p>

      <div className="frame maker">
        <div className="composer checkup" data-open={Boolean(source) || undefined}>
          <section aria-labelledby="video-title" className="access-video" data-over={over || undefined} data-wide={wide || undefined}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files[0]); }}>
            <h2 id="video-title">{part !== null ? "Making your new video" : made ? "Your new video" : "Your video"}</h2>
            {!source && <p className="aside">Up to {longest} seconds. The video stays on your device. Its sound and some small stills go to Sarvam to be heard and looked at.</p>}
            {source && (
              <div className="access-screen">
                <canvas ref={canvas} hidden={part === null} style={shape} role="img" aria-label="Your video, being made" />
                {part === null && <video key={made?.url ?? source.url} src={made?.url ?? source.url} style={shape} controls playsInline aria-label={made ? "Your new video" : `Your video, ${source.name}`} onPlay={(e) => { const v = e.currentTarget; takeOver(() => v.pause()); }} />}
                {part !== null && <progress value={part} max={1} aria-label="Making your video" />}
              </div>
            )}
            <input ref={picker} type="file" accept="video/*" hidden onChange={(e) => { add(e.target.files?.[0]); e.target.value = ""; }} />
            {made && part === null && (
              <div className="access-files">
                {made.longer > 0.1 && <p className="aside">{made.longer.toFixed(0)} seconds longer, because the picture waits for the voice.</p>}
                <div className="controls">
                  <a className="button" href={made.url} download={made.video.name}>Download video</a>
                  {canShare && <button type="button" className="button light" onClick={share}>Share</button>}
                  {made.captions && <button type="button" className="tool" onClick={() => save(made.captions!)}>Caption file (.vtt)</button>}
                  <button type="button" className="tool" onClick={() => save(made.text)}>Everything as text</button>
                </div>
                {!busy && <WhatNext file={made.video} here="access" />}
              </div>
            )}
            <div className="controls">
              {!source && <p className="drop-say"><span><Icon name="film" /></span>Drag your video here, or</p>}
              <button type="button" id="add-video" className={source ? "tool" : "button first"} disabled={busy || opening} onClick={() => picker.current?.click()}><Icon name="add" />{source ? "Use another video" : "Add a video"}</button>
              {!source && <button type="button" className="tool" data-sample disabled={busy || opening} onClick={trySample}>Try it with our sample</button>}
            </div>
            <p className="message" role="status">{opening ? "Opening your video…" : ""}</p>
            {problem?.at === "video" && <p className="problem" role="alert">{problem.text}</p>}
          </section>

          <section aria-labelledby="talk-title" className="access-talk">
            <h2 id="talk-title" className={log.length ? "hidden" : undefined}>What do you need?</h2>
            {source && (log.length > 0) && (
              <dl className="verdict" aria-label="Who your video works for">
                {needs.map((need) => {
                  const row = report[need];
                  return (
                    <div key={need} data-state={row?.state ?? "none"}>
                      <dt>{who[need]}</dt>
                      <dd><strong>{row && <Icon name={marks[row.state]} />}{row ? words[row.state] : busy ? "Checking" : "Not checked"}</strong>{row && <span>{row.note}</span>}</dd>
                    </div>
                  );
                })}
              </dl>
            )}
            {log.length > 0 && (
              <div className="chat" role="group" aria-label="Conversation with the agent">
                {log.map((e) => {
                  if (e.kind === "job") return <p key={e.id} className="chat-job" data-state={e.state}>{e.state === "on" ? <i aria-hidden="true" /> : <Icon name={e.state === "done" ? "done" : "less"} />}{e.state === "failed" ? `${jobs[e.tool]![0]}: not finished` : jobs[e.tool]![e.state === "on" ? 0 : 1]}</p>;
                  if (e.kind === "ask") return (
                    <div key={e.id} className="chat-ask" role="group" aria-labelledby={`ask${e.id}`}>
                      <p id={`ask${e.id}`} tabIndex={-1}>{e.text}</p>
                      {e.answer ? <p className="chat-you"><span className="hidden">You: </span>{e.answer}</p> : <div className="controls">{e.choices.map((c) => <button key={c} type="button" className="button light" onClick={() => answering.current?.(c)}>{c}</button>)}</div>}
                    </div>
                  );
                  return <p key={e.id} className={`chat-${e.kind}`}><span className="hidden">{e.kind === "you" ? "You: " : "Agent: "}</span>{e.text.trim()}</p>;
                })}
                {busy && log.at(-1)?.kind !== "job" && !waiting && <span className="chat-wait"><span className="hidden">The agent is thinking</span><i aria-hidden="true" /></span>}
                <div ref={end} />
              </div>
            )}
            {problem?.at === "talk" && <p className="problem" role="alert">{problem.text}</p>}
            <form className="chat-form" onSubmit={submit}>
              <label className="hidden" htmlFor="wish">{waiting ? "Your answer" : "What you need"}</label>
              <span className="ring-box"><Ring /><textarea id="wish" ref={box} rows={1} value={wish} maxLength={500} placeholder={waiting ? "Or answer in your own words" : log.length ? "Ask for something else" : "Any language. For example: my mother is blind, tell her what it shows"}
                onChange={(e) => setWish(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e); }} /></span>
              {busy && !waiting ? <button type="button" className="button light" onClick={stop}><Icon name="stop" solid />Stop</button> : <button type="submit" className="button">{waiting ? "Answer" : "Send"}</button>}
              {waiting && <button type="button" className="tool" onClick={stop}><Icon name="stop" solid />Stop</button>}
            </form>
            {!log.length && <ul className="asks" aria-label="Common requests">{wishes.map((w) => <li key={w}><button type="button" className="tool" onClick={() => submit(undefined, w)}>{w}</button></li>)}</ul>}
          </section>
        </div>
      </div>
      <p className="aside access-note">It can miss something, so watch the result before you post it. If you&rsquo;d rather talk than type, <Link href="/saathi">use Saathi</Link>.</p>
    </>
  );
}
