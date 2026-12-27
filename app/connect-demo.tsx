"use client";

import Link from "next/link";
import { useState } from "react";
import { usePreview } from "./cast.tsx";
import { Icon } from "./studio/icons.tsx";

export type Answers = {
  voices: { id: string; name: string; about: string }[];
  captions: { text: string; was: number; now: number }[];
  line: { feeling: string; text: string }[]; listen: string;
};
const asks = [
  { id: "voice", name: "Find a voice", ask: "Which Telugu voice suits a sad story? Let me hear a few.", say: "Here are three. Listen before you choose." },
  { id: "captions", name: "Fix captions", ask: "Check these captions and fix what’s too fast to read.", say: "Two were gone too soon. I gave them more time and kept every word." },
  { id: "line", name: "Direct a line", ask: "Direct this line so it starts warm and ends cold.", say: "The feeling turns in the middle. You can hear it performed." },
] as const;
const seconds = (n: number) => `${n.toFixed(1)} s`;

/** One request and its answer. The voices really play. */
export function Demo({ answers }: { answers: Answers }) {
  const [at, setAt] = useState(0), { playing, problem, hear } = usePreview(), now = asks[at];
  return (
    <div className="demo">
      <div className="demo-asks" role="group" aria-label="Choose an example">
        {asks.map((a, i) => <button key={a.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)}><strong>{a.name}</strong><span>{a.ask}</span></button>)}
      </div>
      <div className="demo-chat" aria-live="polite">
        <div key={now.id} className="demo-turn">
          <p className="demo-you">{now.ask}</p>
          <p className="demo-used"><img src="/icon.svg" alt="" width={24} height={24} />Used Prabhav<Icon name="done" /></p>
          <p>{now.say}</p>
          {now.id === "voice" && <ul className="demo-voices">{answers.voices.map((v) => (
            <li key={v.id} data-playing={playing === v.id || undefined}>
              <button type="button" aria-label={`${playing === v.id ? "Stop" : "Hear"} ${v.name}`} onClick={() => hear("te-IN", v.id)}><Icon name={playing === v.id ? "stop" : "play"} solid /></button>
              <span><strong>{v.name}</strong><small>{v.about}</small></span>
            </li>))}</ul>}
          {now.id === "captions" && <ul className="demo-captions">{answers.captions.map((c) => <li key={c.text}><span>{c.text}</span>{Math.abs(c.was - c.now) < 0.05 ? <b>{seconds(c.was)}</b> : <b data-fixed><s><span className="visually-hidden">Was </span>{seconds(c.was)}</s> <span className="visually-hidden">, now </span>{seconds(c.now)}</b>}</li>)}</ul>}
          {now.id === "line" && <><ul className="demo-line">{answers.line.map((l) => <li key={l.text}><small>{l.feeling}</small><span lang="te">{l.text}</span></li>)}</ul><Link className="button light" href={answers.listen}>Hear it performed</Link></>}
          {problem && <p className="problem" role="alert">{problem}</p>}
        </div>
      </div>
      <p className="demo-note">An example chat. The answers are what Prabhav&rsquo;s tools return, and the voices are AI.</p>
    </div>
  );
}
