"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { languages, type Language } from "../../lib/types.ts";
import { Pick, tongues } from "../pick.tsx";
import { useLeave } from "../finish.tsx";
import { Ring } from "../studio/extras.tsx";
import { Icon } from "../studio/icons.tsx";
import { quiet, takeOver } from "../studio/record.ts";
import { explain } from "../studio/stream.ts";
import { openMic, startCall, type Mic, type Start, type Turn } from "./line.ts";
import { join, type Said } from "./script.ts";
import "./rehearse.css";
import { RehearseShow } from "../show/show.tsx";
import { Making } from "../show/making.tsx";

type Part = { scene: string; you: string; partner: string; language: Language; line: string };
type Ready = Start & { line: string; meaning: string; seconds: number };

const examples: (Part & { name: string })[] = [
  { name: "The sold scooter", scene: "Late at night, a daughter tells her father she sold his old scooter to pay his hospital bill.", you: "The daughter", partner: "Her father", language: "te-IN", line: "" },
  { name: "The last bus", scene: "Two old friends who stopped talking ten years ago meet at a bus stop. The last bus is about to leave.", you: "The one who left", partner: "The one who stayed", language: "hi-IN", line: "" },
  { name: "The missing file", scene: "An honest clerk refuses to change a land record. The local leader is standing at the desk, smiling.", you: "The clerk", partner: "The local leader", language: "ta-IN", line: "" },
];
/** A line sent here from the Dialogue studio. */
export const carried = "prabhav-rehearse";
const blank: Part = { scene: "", you: "", partner: "", language: "hi-IN", line: "" };

export function Rehearse({ open, seconds }: { open: boolean; seconds: number }) {
  const [part, setPart] = useState<Part>(blank);
  const [state, setState] = useState<"form" | "opening" | "live" | "done">("form");
  const [ready, setReady] = useState<Ready | null>(null);
  const [script, setScript] = useState<Said[]>([]);
  const [turn, setTurn] = useState<Turn>("partner");
  const [left, setLeft] = useState(seconds);
  const [hush, setHush] = useState(false), [error, setError] = useState(""), [copied, setCopied] = useState(false);
  const kept = useLeave(script.length ? `said-${script.length}` : part.scene.trim() ? "scene" : undefined);
  const call = useRef<{ end: () => void } | null>(null), mic = useRef<Mic | null>(null), gone = useRef(false), attempt = useRef(0);
  const meter = useRef<HTMLDivElement>(null), page = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  const set = (change: Partial<Part>) => setPart((p) => ({ ...p, ...change }));
  const html = languages[part.language].html, busy = state === "opening" || state === "live";

  useEffect(() => {
    gone.current = false;
    try {
      const found = JSON.parse(sessionStorage.getItem(carried) ?? "null");
      if (found?.scene && found.language in languages) setPart({ scene: String(found.scene).slice(0, 600), line: String(found.line ?? "").slice(0, 400), language: found.language, you: "The one who says this line", partner: "The other person in the scene" });
      sessionStorage.removeItem(carried);
    } catch { /* Nothing was sent. */ }
    return () => { gone.current = true; attempt.current++; call.current?.end(); mic.current?.close(); };
  }, []);
  useEffect(() => { if (page.current) page.current.scrollTop = page.current.scrollHeight; }, [script]);
  useEffect(() => { if (state === "live" || state === "done") title.current?.focus({ preventScroll: true }); }, [state]);
  useEffect(() => {
    if (state !== "live") return;
    const until = performance.now() + seconds * 1000;
    const clock = setInterval(() => {
      const now = Math.max(0, Math.ceil((until - performance.now()) / 1000));
      setLeft(now);
      if (!now) call.current?.end();
    }, 250);
    return () => clearInterval(clock);
  }, [state, seconds]);

  async function begin(e?: FormEvent) {
    e?.preventDefault();
    if (busy) return;
    if (part.scene.trim().length < 10 || !part.you.trim() || !part.partner.trim()) { setError("Describe the scene in a sentence or two, and say who you both play."); return; }
    const mine = ++attempt.current;
    quiet();
    setError(""); setScript([]); setCopied(false); setLeft(seconds); setTurn("partner"); setState("opening");
    let room: Mic | null = null;
    try {
      room = await openMic();
      if (mine !== attempt.current) return room.close();
      mic.current = room;
      const response = await fetch("/api/rehearse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(part) });
      const reply = await response.json().catch(() => null);
      if (!response.ok || !reply?.url) throw new Error(reply?.error ?? "The rehearsal couldn't start. Try again.");
      if (mine !== attempt.current) return room.close();
      setReady(reply);
      const live = startCall(room, reply, {
        onReady: () => { if (!gone.current) setState("live"); },
        onSaid: (said) => setScript((s) => join(s, said)),
        onTurn: setTurn,
        onLoud: (level) => meter.current?.style.setProperty("--loud", String(Math.min(1, level * 1.6))),
        onEnd: (why) => {
          call.current = null; mic.current = null;
          if (gone.current) return;
          if (why === "lost") { setState("form"); setError("We couldn't reach your scene partner. Check your connection and try again."); }
          else { setHush(why === "quiet"); setState("done"); }
        },
      });
      call.current = live;
      takeOver(() => live.end());
    } catch (problem) {
      room?.close();
      mic.current = null;
      if (mine !== attempt.current) return;
      setState("form");
      const name = problem instanceof Error ? problem.name : "";
      setError(name === "NotAllowedError" ? "The microphone is blocked. Allow it in your browser's address bar, then try again."
        : name === "NotFoundError" ? "We couldn't find a microphone. Connect one and try again." : explain(problem));
    }
  }

  async function copy() {
    const text = script.map((s) => `${s.who === "you" ? part.you : part.partner}: ${s.text}`).join("\n\n");
    try { await navigator.clipboard.writeText(text); kept(); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setError("Copying isn't allowed here. Select the script and copy it instead."); }
  }

  if (!open) return <div className="opening"><h1>Rehearsals open soon</h1><p>Your scene partner isn&rsquo;t connected yet. Until then, <Link href="/studio">write a scene and hear it</Link>.</p></div>;

  if ((state === "live" || state === "done") && ready) return (
    <section className="stage" aria-labelledby="stage-title">
      <h1 id="stage-title" ref={title} tabIndex={-1}>{state === "done" ? "That’s a rehearsal." : turn === "you" ? "Your line." : "Listen."}</h1>
      {state === "done" && hush && <p>Your partner ended the scene, which happens after a few quiet seconds. Go again and jump in as soon as they finish.</p>}
      {state === "live" && (
        <>
          <div className="pair" ref={meter} data-turn={turn}>
            <p data-who="partner"><span className="face" aria-hidden="true"><Icon name="sound" /></span><strong>{part.partner}</strong><span>AI voice</span></p>
            <p data-who="you"><span className="face" aria-hidden="true"><Icon name="mic" /></span><strong>{part.you}</strong><span>You</span></p>
          </div>
          {!script.some((s) => s.who === "you") && ready.line && <div className="cue"><p>You could start with</p><p className="line" lang={html}>{ready.line}</p>{ready.meaning && <p className="meaning">{ready.meaning}</p>}</div>}
        </>
      )}
      {script.length > 0 && (
        <div className="script" ref={page} tabIndex={0} role="region" aria-label="The scene so far">
          {script.map((s, i) => <p key={i} data-who={s.who}><span>{s.who === "you" ? part.you : part.partner}</span><span lang={html}>{s.text}</span></p>)}
        </div>
      )}
      {state === "live" ? (
        <div className="stage-end">
          <p className="time"><span aria-hidden="true">{left} seconds left</span></p>
          <button type="button" className="button" onClick={() => call.current?.end()}><Icon name="stop" solid />End the scene</button>
        </div>
      ) : (
        <div className="controls">
          <button type="button" className="button" onClick={() => begin()}><Icon name="mic" />Go again</button>
          <button type="button" className="tool" onClick={() => { setState("form"); setError(""); }}>Change the scene</button>
          {script.length > 0 && <button type="button" className="tool" onClick={copy}>{copied ? "Copied" : "Copy the script"}</button>}
        </div>
      )}
      <p className="hidden" role="status">{state === "live" && left === 15 ? "15 seconds left" : ""}</p>
      {error && <p className="problem" role="alert">{error}</p>}
    </section>
  );

  return (
    <>
    <form className="opening" onSubmit={begin}>
        <h1>Say your lines to someone who answers</h1>
        <p id="hint">Set the scene and speak. Your AI scene partner replies aloud, in character, and changes with how you play it.</p>
        <div className="setup"><Pick label="Rehearse in" wide value={part.language} onChange={(language) => set({ language, line: "" })} options={tongues} disabled={busy} /></div>
        <div className="frame">
          <Ring />
          <div className="composer">
            <textarea aria-label="The scene" value={part.scene} rows={3} maxLength={600} disabled={busy} placeholder="What's happening, and where?" aria-describedby="hint" onChange={(e) => set({ scene: e.target.value })} />
            <div className="roles">
              <label className="field"><span>You play</span><input type="text" value={part.you} maxLength={60} disabled={busy} placeholder="The daughter" onChange={(e) => set({ you: e.target.value })} /></label>
              <label className="field"><span>Your partner plays</span><input type="text" value={part.partner} maxLength={60} disabled={busy} placeholder="Her father" onChange={(e) => set({ partner: e.target.value })} /></label>
            </div>
            {part.line && <div className="your-line"><p><span>Your line: </span><span lang={html}>{part.line}</span></p><button type="button" className="tool" disabled={busy} onClick={() => set({ line: "" })}>Remove</button></div>}
            <div className="tools"><button className="button go" aria-disabled={busy}><Icon name="mic" />{busy ? "Setting the scene…" : "Start rehearsing"}</button></div>
          </div>
        </div>
        <p className="message" role="status">{busy ? "Your partner is getting into character." : ""}</p>
        {busy && <Making now="Your partner is getting into character" word="Rehearsing" />}
        {error && <p className="problem" role="alert">{error}</p>}
        {!busy && (
          <div className="tries">
            <span id="tries">Or start from one of these</span>
            <ul aria-labelledby="tries">{examples.map(({ name, ...e }) => <li key={name}><button type="button" className="tool" onClick={() => { setPart(e); setError(""); }}>{name}</button></li>)}</ul>
          </div>
        )}
        <p className="fine">Each scene lasts up to {seconds} seconds. Your voice goes to Sarvam for the call, and what is said may be kept in our Sarvam account. Say &ldquo;cut&rdquo; for a note on your delivery. Earphones work best.</p>
      </form>
      <RehearseShow />
    </>
  );
}
