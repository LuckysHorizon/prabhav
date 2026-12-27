"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { voiceInput } from "../../lib/revoice.ts";
import { languages } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import type { z } from "zod";
import { Icon } from "../studio/icons.tsx";
import { quiet, takeOver } from "../studio/record.ts";

type Line = z.infer<typeof voiceInput>;
const feelings = { cold: "Cold", warm: "Warm", joyful: "Joyful", sad: "Sad", angry: "Angry", afraid: "Afraid", unsure: "Unsure", whisper: "Whispered", shout: "Shouted" };

/** A line someone's agent directed. It arrives in the link, and is performed only when the person asks. */
export function Hear() {
  const [line, setLine] = useState<Line | null>(), [state, setState] = useState<"" | "making" | "playing">(""), [problem, setProblem] = useState("");
  const made = useRef(""), stopping = useRef<AbortController | null>(null);
  useEffect(() => {
    const read = () => {
      let found: Line | null = null;
      try {
        const sent = voiceInput.parse(JSON.parse(new URLSearchParams(location.hash.slice(1)).get("line") ?? ""));
        if (voices[sent.language][sent.speaker].some((v) => v.id === sent.voice)) found = sent;
      } catch { /* Not a line. */ }
      if (made.current) URL.revokeObjectURL(made.current);
      quiet(); made.current = ""; setProblem(""); setState(""); setLine(found);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => { window.removeEventListener("hashchange", read); stopping.current?.abort(); quiet(); if (made.current) URL.revokeObjectURL(made.current); };
  }, []);

  const play = async () => {
    if (state === "making") return;
    if (state === "playing") { quiet(); return; }
    setProblem("");
    try {
      if (!made.current) {
        setState("making");
        stopping.current = new AbortController();
        const response = await fetch("/api/revoice/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(line), signal: stopping.current.signal });
        if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "The line couldn’t be performed. Try again.");
        made.current = URL.createObjectURL(await response.blob());
      }
      const sound = new Audio(made.current), stop = () => { sound.pause(); setState(""); };
      takeOver(stop);
      sound.onended = stop;
      setState("playing");
      await sound.play();
    } catch (error) {
      setState("");
      if ((error as Error).name !== "AbortError") setProblem((error as Error).message);
    }
  };

  if (line === undefined) return <div className="agents" />;
  if (!line) return <div className="agents"><header className="agents-top"><h1>There&rsquo;s no line in this link</h1><p>Ask your agent for a new one, or <Link href="/studio">write a line here</Link>.</p></header></div>;
  const voice = voices[line.language][line.speaker].find((v) => v.id === line.voice)!, lang = line.language.slice(0, 2).replace("od", "or");
  return (
    <div className="agents listen-page">
      <h1>Hear this line</h1>
      <p className="listen-line">{line.lines.map((l, i) => <span key={i}><span lang={lang}>{l.text}</span><small>{feelings[l.emotion]}</small></span>)}</p>
      <button type="button" className="button" aria-disabled={state === "making"} onClick={play}><Icon name={state === "playing" ? "stop" : "play"} solid />{state === "making" ? "Performing…" : state === "playing" ? "Stop" : "Play"}</button>
      <p className="listen-by">{voice.name}, an AI voice, in {languages[line.language].name}. The words came with the link, not from Prabhav.</p>
      <p role="alert" className={problem ? "problem" : undefined}>{problem}</p>
      <p>Want to change it? <Link href="/studio">Open Dialogue</Link></p>
    </div>
  );
}
