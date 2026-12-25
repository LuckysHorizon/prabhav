"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { heroLines } from "../lib/hero.ts";
import { Icon } from "./studio/icons.tsx";
import "./pipeline.css";

type Tool = { name: string; icon?: string; drawn?: "mic" | "words" | "film" };
const tools = {
  document: { name: "Document AI", icon: "document" },
  dictate: { name: "Dictate", drawn: "mic" },
  saaras: { name: "Saaras", icon: "saaras" },
  ask: { name: "Sarvam 105B", icon: "sarvam-105b" },
  factory: { name: "Token Factory", icon: "token-factory" },
  prism: { name: "Prism", icon: "prism" },
  translate: { name: "Translate", drawn: "words" },
  bulbul: { name: "Bulbul", icon: "bulbul" },
  voice: { name: "Latest TTS model", icon: "voice" },
  device: { name: "Your browser", drawn: "film" },
} satisfies Record<string, Tool>;
type Id = keyof typeof tools;

const stages: [string, Id[]][] = [
  ["Hear", ["document", "dictate", "saaras"]],
  ["Think", ["ask", "factory", "prism", "translate"]],
  ["Speak", ["bulbul", "voice"]],
  ["Finish", ["device"]],
];

const cold = heroLines["te-IN"].cold;
type Job = { id: string; name: string; ask: string; steps: { by: Id; does: string; gives: string; lang?: string }[]; sound?: string; hear?: string; href: string; go: string };
/** Each job in the order our code calls the tools. The words in them are examples. */
const jobs: Job[] = [
  {
    id: "edit", name: "Edit a video", ask: "Um, take out the pauses and add captions in Urdu", href: "/editor", go: "Edit a video",
    steps: [
      { by: "dictate", does: "Writes down your request", gives: "Take out the pauses and add captions in Urdu." },
      { by: "factory", does: "Plans the edit", gives: "Two steps: pauses, then captions" },
      { by: "saaras", does: "Listens, and times every word", gives: "Each word gets its start and end" },
      { by: "translate", does: "Writes the captions in Urdu", gives: "Laid out from right to left" },
      { by: "device", does: "Makes the cuts on your timeline", gives: "Undo any of it, or all of it" },
    ],
  },
  {
    id: "dialogue", name: "Write a dialogue", ask: "A photo of a script page: one hero, twenty villains", href: "/studio", go: "Write a dialogue", sound: "/hero/te-cold.m4a", hear: "Hear a line",
    steps: [
      { by: "document", does: "Reads the page", gives: "The scene, the people and their lines" },
      { by: "ask", does: "Asks what the page leaves out", gives: "What happened just before this line?" },
      { by: "bulbul", does: "Reads the question aloud", gives: "Answer by talking, typing or tapping" },
      { by: "factory", does: "Writes 16 lines", gives: "Each looks for the punch somewhere else" },
      { by: "prism", does: "Ranks them", gives: "The best three go on" },
      { by: "voice", does: "Performs them", gives: cold.rows.join(" "), lang: "te" },
    ],
  },
  {
    id: "revoice", name: "Change the language", ask: "Say my Hindi video in Telugu", href: "/revoice", go: "Re-voice a video", sound: "/samples/talk-te.mp4", hear: "Hear one in Telugu",
    steps: [
      { by: "saaras", does: "Writes down what is said, and when", gives: "Every line with its moment" },
      { by: "factory", does: "Carries the lines into Telugu", gives: "Kept short enough to fit" },
      { by: "voice", does: "Performs them", gives: "One voice from start to end" },
      { by: "saaras", does: "Listens to the new recording", gives: "Finds where each line landed" },
      { by: "device", does: "Puts every line in its place", gives: "Your video never leaves your device" },
    ],
  },
];

const beat = 1900;

/** The tools at work. The light between them is adapted from Magic UI's Animated Beam (MIT), without its libraries. */
export function Pipeline({ open }: { open: boolean }) {
  const [job, setJob] = useState(jobs[0]), [at, setAt] = useState(0), [playing, setPlaying] = useState(false), [paths, setPaths] = useState<string[]>([]), [sounding, setSounding] = useState(false);
  const board = useRef<HTMLDivElement>(null), audio = useRef<HTMLAudioElement>(null), started = useRef(false);
  const { steps } = job, done = at >= steps.length;

  // It plays once, the first time it is seen, and waits whenever it is out of sight.
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => {
      setSeen(entry.isIntersecting);
      if (entry.intersectionRatio < 0.35 || started.current) return;
      started.current = true;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) setAt(99); else setPlaying(true);
    }, { threshold: [0, 0.35] });
    watch.observe(board.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!playing || !seen) return;
    if (done) { setPlaying(false); return; }
    const next = setTimeout(() => setAt((n) => n + 1), beat);
    return () => clearTimeout(next);
  }, [playing, seen, at, done]);

  // One curve from each tool to the next, drawn again when the layout changes.
  useLayoutEffect(() => {
    const draw = () => {
      const box = board.current!.getBoundingClientRect(), wide = matchMedia("(min-width: 56rem)").matches;
      const middle = (id: Id) => { const r = board.current!.querySelector(`[data-tool="${id}"]`)!.getBoundingClientRect(); return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2]; };
      setPaths(job.steps.slice(1).map((s, i) => {
        const [x, y] = middle(job.steps[i].by), [u, v] = middle(s.by); // Stages stand side by side on a wide screen, and one under another on a phone.
        const across = wide ? Math.abs(u - x) > 9 : Math.abs(v - y) < 9;
        // A trip back takes its own way, so it doesn't hide under the trip out.
        const bend = !wide && job.steps.slice(0, i).some((p) => p.by === s.by) ? 46 : 0;
        return across ? `M${x} ${y}C${(x + u) / 2} ${y + bend} ${(x + u) / 2} ${v + bend} ${u} ${v}` : `M${x} ${y}C${x + bend} ${(y + v) / 2} ${u + bend} ${(y + v) / 2} ${u} ${v}`;
      }));
    };
    draw();
    const size = new ResizeObserver(draw);
    size.observe(board.current!);
    return () => size.disconnect();
  }, [job]);

  const hush = () => { audio.current?.pause(); setSounding(false); };
  const start = (next: Job) => {
    hush(); started.current = true; setJob(next);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setAt(99); else { setAt(0); setPlaying(true); }
  };
  const state = (id: Id) => steps[at]?.by === id ? "now" : steps.slice(0, at).some((s) => s.by === id) ? "done" : steps.some((s) => s.by === id) ? "next" : "off";

  return (
    <section className="pipeline" id="pipeline" aria-labelledby="pipeline-title">
      <div className="intro">
        <h2 id="pipeline-title">One request, passed from tool to tool</h2>
        <p>Prabhav picks the Sarvam tools each job needs and hands the work along. Choose a job and watch.</p>
      </div>
      <div className="hear-in" role="group" aria-label="Job">
        {jobs.map((j) => <button key={j.id} type="button" aria-pressed={job === j} onClick={() => start(j)}>{j.name}</button>)}
      </div>

      <div className="pl">
        <div className="pl-board" ref={board} aria-hidden="true">
          <svg className="pl-beams">{paths.map((d, i) => (
            <g key={`${job.id}${i}`} data-state={i + 1 < at ? "done" : i + 1 === at ? "now" : "next"}><path d={d} /><path className="pl-light" d={d} pathLength={1} /></g>
          ))}</svg>
          {stages.map(([stage, ids]) => (
            <div key={stage} className="pl-stage"><p>{stage}</p>
              <ul>{ids.map((id) => {
                const tool: Tool = tools[id];
                return <li key={id} data-tool={id} data-state={state(id)}>{tool.icon ? <img src={`/tools/${tool.icon}.svg`} width={30} height={30} alt="" /> : <span><Icon name={tool.drawn!} /></span>}{tool.name}</li>;
              })}</ul>
            </div>
          ))}
        </div>

        <div className="pl-run">
          <p className="pl-ask"><span className="hidden">The request: </span>{job.ask}</p>
          <ol>
            {steps.map((s, i) => (
              <li key={`${job.id}${i}`} data-state={i < at ? "done" : i === at ? "now" : "next"}>
                <span className="pl-mark" aria-hidden="true">{i < at && <Icon name="done" />}</span>
                <p><strong>{tools[s.by].name}</strong> {s.does.charAt(0).toLowerCase() + s.does.slice(1)}<span lang={s.lang}>{s.gives}</span></p>
              </li>
            ))}
          </ol>
          <div className="pl-controls">
            <button type="button" className="tool" onClick={() => { if (done) start(job); else setPlaying(!playing); }}><Icon name={done ? "undo" : playing ? "pause" : "play"} solid={!done && !playing} />{done ? "Play again" : playing ? "Pause" : "Play"}</button>
            {job.sound && <button type="button" className="tool" onClick={() => { if (sounding) { hush(); return; } const a = audio.current!; a.src = job.sound!; a.play().then(() => setSounding(true), () => setSounding(false)); }}><Icon name={sounding ? "stop" : "sound"} />{sounding ? "Stop" : job.hear}</button>}
            {open && <Link className="button" href={job.href}>{job.go}</Link>}
          </div>
          <audio ref={audio} preload="none" onEnded={() => setSounding(false)} />
        </div>
      </div>
      <p className="pl-note">An example of how each job runs, so nothing here is charged. Every voice you can hear is Sarvam&rsquo;s latest TTS model.</p>
    </section>
  );
}
