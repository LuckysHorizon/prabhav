"use client";

import { useEffect, useRef, useState } from "react";
import { languages, type Question, type Reading, type SceneInput } from "../../lib/types.ts";
import { Icon } from "./icons.tsx";
import { takeOver } from "./record.ts";
import { Speak } from "./speak.tsx";
import { explain } from "./stream.ts";

export type Answers = SceneInput["answers"];

export function Questions({ list, reading: first, onDone }: { list: Question[]; reading?: Reading; onDone: (answers: Answers, reading?: Reading) => void }) {
  const [answers, setAnswers] = useState<string[]>(list.map(() => ""));
  const [reading, setReading] = useState(first);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "center" });
  }, []);

  const set = (i: number, text: string) => setAnswers((all) => all.map((a, n) => (n === i ? text.slice(0, 400) : a)));
  const given = list.flatMap((q, i) => (answers[i].trim() ? [{ question: q.ask, answer: answers[i].trim() }] : []));

  return (
    <form className="frame asked" onSubmit={(e) => { e.preventDefault(); onDone(given, reading); }}>
      <div className="sheet">
        <h2 ref={heading} tabIndex={-1}>{list.length === 1 ? "One quick question" : `${["Two", "Three"][list.length - 2]} quick questions`}</h2>
        {list.map((q, i) => {
          const lang = languages[q.language].html;
          return (
            <fieldset key={i}>
              <legend lang={lang}>{q.ask}</legend>
              <div className="pills">
                {q.choices.map((c) => (
                  <label key={c} className="pill" lang={lang}>
                    <input type="radio" name={`q${i}`} checked={answers[i] === c} onChange={() => set(i, c)} />
                    <span>{c}</span>
                  </label>
                ))}
              </div>
              <div className="own">
                <input
                  type="text" aria-label="Or answer in your own words" placeholder="Or answer in your own words" maxLength={400}
                  value={q.choices.includes(answers[i]) ? "" : answers[i]} onChange={(e) => set(i, e.target.value)}
                />
                <Speak label="Say it" limit={30} onText={(text) => set(i, text)} />
                <ReadAloud question={q} />
              </div>
            </fieldset>
          );
        })}
        {reading && (
          <fieldset className="reading">
            <legend>How we read your scene</legend>
            <p>Fix anything that&rsquo;s wrong. The lines are written from this.</p>
            {([["who", "Who speaks"], ["to", "To whom"], ["turn", "What changes"]] as const).map(([key, name]) => (
              <label key={key} className="field">
                <span>{name}</span>
                <textarea rows={1} maxLength={key === "turn" ? 300 : 200} value={reading[key]} lang={languages[list[0].language].html}
                  onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
                  onChange={(e) => setReading({ ...reading, [key]: e.target.value })} />
              </label>
            ))}
          </fieldset>
        )}
        <div className="sheet-end">
          <button className="button">{given.length ? "Write the lines" : "Write without answering"}</button>
        </div>
      </div>
    </form>
  );
}

function ReadAloud({ question }: { question: Question }) {
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const [error, setError] = useState("");
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef("");
  const turn = useRef(0);
  const stop = useRef(() => { turn.current++; audio.current?.pause(); setState("idle"); }).current;
  useEffect(() => () => { turn.current++; audio.current?.pause(); if (url.current) URL.revokeObjectURL(url.current); }, []);

  async function play() {
    takeOver(stop);
    const mine = ++turn.current;
    setError("");
    setState("loading");
    try {
      if (!url.current) {
        const { ask, language, signature } = question;
        const response = await fetch("/api/say", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ask, language, signature }) });
        if (!response.ok) throw new Error((await response.json().catch(() => null))?.error);
        url.current = URL.createObjectURL(await response.blob());
      }
      if (mine !== turn.current) return;
      audio.current = new Audio(url.current);
      audio.current.onended = stop;
      await audio.current.play();
      if (mine === turn.current) setState("playing");
    } catch (problem) {
      if (mine !== turn.current) return;
      stop();
      setError(explain(problem));
    }
  }
  return (
    <>
      <button type="button" className="tool" onClick={() => (state === "idle" ? play() : stop())}>
        <Icon name={state === "idle" ? "sound" : "stop"} />{state === "loading" ? "Getting ready…" : state === "playing" ? "Stop" : "Hear the question"}
      </button>
      {error && <p className="problem" role="alert">{error}</p>}
    </>
  );
}
