"use client";
import { useEffect, useState, useRef } from "react";
import type { Pair } from "../../lib/audition.ts";
import saved from "../../public/audition/pair.json";
import { Player } from "./player";

const prompts = ["Which sounds more natural?", "Which stays in a whisper?", "Did either change the words?"];
const key = "prabhav-voice-lab-v1";
function Round({ pair, live }: { pair: Pair; live: boolean }) {
  const [flip, randomize] = useState<boolean | null>(null);
  useEffect(() => randomize(Math.random() < 0.5), []);
  const tracks = flip ? [...pair.tracks].reverse() : pair.tracks;
  const [heard, listen] = useState(0), [answers, vote] = useState(["","",""]), [result, show] = useState("");
  const [stored, save] = useState(false);
  function reveal(skip: boolean) {
    const report = { date: new Date().toISOString(), source: live ? "live" : "recorded", engine: "beta", language: "te-IN", cue: "whisper",  fallback: false,
      ...pair, tracks: tracks.map(({ audio, ...data }, i) => ({ ...data, label: "AB"[i], method: Boolean(i) !== flip ? "split" : "single" })),
      answers: skip ? null : Object.fromEntries(prompts.map((p,i) => [p, answers[i]])) };
    const json = JSON.stringify(report, null, 2);
    show(json);
    if (!skip) try {
      const history = JSON.parse(localStorage.getItem(key) || "[]");
      localStorage.setItem(key, JSON.stringify([...history.slice(-99), report]));
      save(true);
    } catch { /* Download still works without storage. */ }
  }
  if (flip === null) return <p role="status">Preparing the comparison…</p>;
  return <>
    <Player tracks={tracks.map(t => ({ url: t.audio, to: t.seconds }))} onHeard={i => listen(h => h | (1 << i))} />
    {!result ? <>
      <p className="vl-note">Switch takes at the same relative position. {heard !== 3 && "Finish both to rate them."}</p>
      {prompts.map((p,i) => <fieldset key={p} disabled={heard !== 3}><legend>{p}</legend>
        {(i === 2 ? ["A","B","Both","Neither","Unsure"] : ["A","B","Tie","Unsure"]).map(a => <label key={a}><input type="radio" name={p} checked={answers[i] === a} onChange={() => vote(answers.map((v,n) => i === n ? a : v))}/><span>{a}</span></label>)}
      </fieldset>)}
      <button className="vl-main" disabled={heard !== 3 || answers.includes("")} onClick={() => reveal(false)}>Save locally & reveal</button>
      <button onClick={() => reveal(true)}>Skip to results</button>
    </> : <section aria-live="polite"><h2>Behind the takes</h2>
      {tracks.map((t,i) => <div key={i} className="vl-stat"><strong>{"AB"[i]} · {Boolean(i) !== flip ? "Sentence by sentence" : "One request"}</strong>
        <p>{t.voiced}% voiced · {t.seconds.toFixed(2)} s</p><meter min="0" max="100" value={t.voiced} aria-label={"Voiced share " + "AB"[i]} /></div>)}
      <p>Lower voiced share means less detectable pitch, a clue to whispering. Your ears judge naturalness.</p>
      <p className="vl-note">{pair.calls} beta calls · {(pair.ms/1000).toFixed(1)} s generation · estimated ₹{pair.rupees.toFixed(2)} · no fallback</p>
      <p>{stored ? "Rating saved on this device." : "No rating saved."}</p>
      <a download="prabhav-whisper.json" href={"data:application/json;charset=utf-8," + encodeURIComponent(result)}>Download this report without audio or script</a>
    {!live && <p>Check the final sentence. Saaras heard “ఊపి” for “ఊపిరి” in the split take. A listener should confirm the pronunciation.</p>}
    </section>}
  </>;
}

export function Lab() {
  const [pair, set] = useState<Pair>(saved), [busy, wait] = useState(false), [error, fail] = useState(""), [round, reset] = useState(0);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => () => { if (pair !== saved) for (const track of pair.tracks) URL.revokeObjectURL(track.audio); }, [pair]);
  async function generate() {
    const job = controller.current = new AbortController();
    wait(true); fail("");
    try {
      const r = await fetch("/api/audition", { method: "POST", signal: job.signal });
      const data: Pair & { error?: string } = await r.json();
      if (!r.ok) throw new Error(data.error);
      set({ ...data, tracks: data.tracks.map(t => ({ ...t, audio: URL.createObjectURL(new Blob([Uint8Array.from(atob(t.audio), c => c.charCodeAt(0))], { type: "audio/wav" })) })) });
      reset(n => n+1);
    } catch { if (!job.signal.aborted) fail("Live beta unavailable. Your previous pair is still here. No backup voice was substituted."); }
    finally { wait(false); }
  }
  return <article>
    <b>{pair === saved ? "Recorded example" : "Live generation"} · Pooja · Beta TTS</b>
    <blockquote lang="te">ఎవరికీ చెప్పకు. వాళ్ళు మనల్ని చూస్తున్నారు. తలుపు దగ్గర ఎవరో ఉన్నారు. ఊపిరి కూడా తీసుకోకు.</blockquote>
    <p>Don’t tell anyone. They’re watching us. Someone is at the door. Don’t even breathe.</p>
    <Round key={round} pair={pair} live={pair !== saved}/>
    <footer><button className="vl-main" disabled={busy} onClick={generate}>{busy ? "Recording five parts…" : "Generate a live pair"}</button>
    {busy ? <button onClick={() => controller.current?.abort()}>Cancel</button> : <button onClick={() => { set(saved); reset(n => n+1); fail(""); }}>Replay example</button>}
    <p role="status">{error || "Live generation uses five requests from the shared budget. A new pair resets unsaved votes."}</p></footer>
  </article>;
}
