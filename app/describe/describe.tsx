"use client";

import { useEffect, useRef, useState } from "react";
import { arrange, mostStills, roomAt, slotsFor, toText, toVtt, type Described, type Plan } from "../../lib/describe.ts";
import { batches, longest, type Said, type Word } from "../../lib/revoice.ts";
import { languages, type Language } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { json, send } from "../editor/jobs.ts";
import { Pick, tongues } from "../pick.tsx";
import { voiced } from "../revoice/recast.tsx";
import { openVideo, soundOf, type Clip, type Source } from "../revoice/video.ts";
import { shoot } from "../studio/film.ts";
import { Icon } from "../studio/icons.tsx";
import { clock, quiet, takeOver, wavOf } from "../studio/record.ts";
import { explain } from "../studio/stream.ts";
import { described, sheetsOf, stillsAt, tidied } from "./film.ts";

const stages = { listening: "Listening for the pauses", looking: "Looking at the picture", voicing: "Recording the descriptions", making: "Putting it all together" };
type Stage = keyof typeof stages;
type Cue = { id: number; at: number; text: string; english: string; sure: boolean };
type Heard = { words: Word[]; lines: Said[] };
type Work = { cues: Cue[]; summary: string; language: Language };
type Made = { url: string; file: File; plan: Plan; cues: Cue[] };
type Answer = { id: number; at: number; question: string; text: string; language: Language };
type Place = "video" | "ask" | "make";

const asks = ["Is my face in the frame?", "Is it too dark?", "What is behind me?", "Read the words on the screen"];
const at = (t: number) => clock(Math.floor(t));
/** "1 minute 5 seconds", since a screen reader says "1:05" as a time of day. */
const aloud = (t: number) => { const s = Math.floor(t), m = Math.floor(s / 60), n = (c: number, w: string) => `${c} ${w}${c === 1 ? "" : "s"}`; return m ? `${n(m, "minute")} ${n(s % 60, "second")}` : n(s, "second"); };
let count = 0;

export function Describe() {
  const [source, setSource] = useState<Source | null>(null);
  const [opening, setOpening] = useState(false);
  const [about, setAbout] = useState("");
  const [language, setLanguage] = useState<Language>("hi-IN");
  const [speaker, setSpeaker] = useState<"man" | "woman">("woman");
  const [voice, setVoice] = useState(voices["hi-IN"].woman[0].id);
  const [holds, setHolds] = useState<"wait" | "pauses">("wait");
  const [heard, setHeard] = useState<Heard | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [changed, setChanged] = useState(false);
  const [stage, setStage] = useState<Stage | "">("");
  const [part, setPart] = useState(0);
  const [problem, setProblem] = useState<{ at: Place; text: string } | null>(null);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState("");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [sounding, setSounding] = useState<number | null>(null);
  const [news, setNews] = useState("");
  const [over, setOver] = useState(false);

  const picker = useRef<HTMLInputElement>(null), player = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement>(null), heading = useRef<HTMLHeadingElement>(null), list = useRef<HTMLOListElement>(null), adding = useRef<HTMLButtonElement>(null);
  const control = useRef<AbortController | null>(null), open = useRef<Source | null>(null), sound = useRef<HTMLAudioElement | null>(null);
  open.current = source;
  const busy = stage !== "";

  useEffect(() => () => { control.current?.abort(); open.current?.close(); quiet(); }, []);
  useEffect(() => () => { if (made) URL.revokeObjectURL(made.url); }, [made]);

  async function add(file: File | undefined) {
    if (!file || busy || opening || asking) return;
    setProblem(null); setOpening(true); quiet();
    try {
      const next = await openVideo(file);
      open.current?.close();
      setSource(next); setHeard(null); setWork(null); setMade(null); setAnswers([]); setAbout(""); setNow(0);
      setNews(`${file.name} is open. It is ${aloud(next.seconds)} long.`);
      // The button that was pressed may be gone now, and a keyboard needs somewhere to be.
      requestAnimationFrame(() => document.getElementById("play")?.focus({ preventScroll: true }));
    } catch (error) { setProblem({ at: "video", text: explain(error) }); }
    finally { setOpening(false); }
  }
  async function trySample() {
    setProblem(null); setOpening(true);
    let file: File | undefined;
    try {
      const response = await fetch("/samples/talk.mp4");
      if (!response.ok) throw new Error("The sample video didn't load. Check your connection and try again.");
      file = new File([await response.blob()], "Tea stall, Hindi AI voice.mp4", { type: "video/mp4" });
    } catch (error) { setProblem({ at: "video", text: explain(error) }); }
    setOpening(false);
    if (file) await add(file);
  }

  function cast(nextLanguage: Language, nextSpeaker: "man" | "woman") {
    setLanguage(nextLanguage); setSpeaker(nextSpeaker); setVoice(voices[nextLanguage][nextSpeaker][0].id); setChanged(true);
  }
  const go = (t: number) => { const v = player.current, s = open.current; if (v && s) { v.currentTime = Math.min(s.seconds, Math.max(0, t)); setNow(v.currentTime); setNews(`At ${aloud(v.currentTime)}`); } };
  function toggle() {
    const v = player.current;
    if (!v) return;
    if (v.paused) { takeOver(() => v.pause()); v.play().catch(() => {}); } else v.pause();
  }

  /** Plays a line in the chosen voice, or stops it. */
  async function hear(id: number, text: string, spoken: Language) {
    if (sounding === id) { quiet(); return; }
    quiet(); setProblem(null); setSounding(id);
    const mine = new Audio(), stop = () => { mine.pause(); if (sound.current === mine) { sound.current = null; setSounding(null); } };
    sound.current = mine;
    takeOver(stop);
    try {
      const own = spoken === language, who = own ? speaker : "woman", [clip] = (await Promise.all(batches([{ text, emotion: "warm" as const }]).map((b) => voiced(b, spoken, who, own ? voice : voices[spoken].woman[0].id))))[0];
      if (sound.current !== mine) return;
      const url = URL.createObjectURL(wavOf(clip.sound, clip.hz));
      mine.src = url;
      mine.onended = () => { URL.revokeObjectURL(url); stop(); };
      await mine.play();
    } catch (error) { if (sound.current === mine) { stop(); setProblem({ at: id < 0 ? "ask" : "make", text: explain(error) }); } }
  }

  async function ask(text: string) {
    const wish = text.trim();
    if (!source || asking || busy) return;
    if (wish.length < 2) { setProblem({ at: "ask", text: "Write a question first." }); document.getElementById("question")?.focus(); return; }
    const moment = player.current?.currentTime ?? 0;
    quiet(); player.current?.pause(); setProblem(null); setAsking(wish);
    try {
      const { answer } = await send<{ answer: string }>("/api/describe/ask", json({ language, question: wish, about, stills: await stillsAt(source, moment) }, new AbortController().signal));
      setAnswers((all) => [{ id: -++count, at: moment, question: wish, text: answer, language }, ...all].slice(0, 12));
      setQuestion("");
    } catch (error) { setProblem({ at: "ask", text: explain(error) }); }
    finally { setAsking(""); }
  }

  async function run(job: (signal: AbortSignal) => Promise<void>) {
    if (busy || opening) return;
    quiet(); player.current?.pause(); setProblem(null);
    const mine = new AbortController();
    control.current = mine;
    try { await job(mine.signal); }
    catch (error) { if (!mine.signal.aborted) { console.error(error); setProblem({ at: "make", text: explain(error) }); } }
    finally { if (control.current === mine) { control.current = null; setStage(""); } }
  }
  const stop = () => { control.current?.abort(); control.current = null; setStage(""); setNews("Stopped"); };

  async function listen(from: Source, signal: AbortSignal): Promise<Heard> {
    if (heard) return heard;
    setStage("listening");
    const wav = await soundOf(from);
    let found: Heard = { words: [], lines: [] };
    if (wav) {
      try { found = await send<Heard>("/api/revoice/hear", { body: wav, headers: { "Content-Type": "audio/wav" }, signal }); }
      // Music and street sounds have no words, and that is a fine answer.
      catch (error) { if ((error as { status?: number }).status !== 422) throw error; }
    }
    setHeard(found);
    return found;
  }

  /** Records the lines and makes the video. Lines are recorded in groups, and only a group that changed is paid for again. */
  async function finish(next: Work, said: Heard, from: Source, signal: AbortSignal) {
    setStage("voicing");
    const cues = [...next.cues].sort((a, b) => a.at - b.at);
    const clips: Clip[] = tidied((await Promise.all(batches(cues.map((c) => ({ text: c.text.trim(), emotion: "warm" as const }))).map((group) => voiced(group, next.language, speaker, voice)))).flat());
    if (signal.aborted) return;
    setStage("making"); setPart(0);
    const plan = arrange(cues.map((c, i) => ({ at: c.at, room: roomAt(said.words, c.at, from.seconds), long: clips[i].sound.length / clips[i].hz })), from.seconds, holds === "wait");
    const film = await described(from, clips, plan), screen = canvas.current!;
    screen.width = film.width; screen.height = film.height;
    const { blob, kind } = await shoot(film, screen, setPart, signal), name = `${from.name.replace(/\.\w+$/, "")} (described in ${languages[next.language].name}).${kind}`;
    setMade({ url: URL.createObjectURL(blob), file: new File([blob], name, { type: blob.type }), plan, cues });
    setChanged(false);
    setNews("Your described video is ready.");
  }

  function make() {
    if (!source) { setProblem({ at: "video", text: "Add a video first." }); document.getElementById("add-video")?.focus(); return; }
    run(async (signal) => {
      requestAnimationFrame(() => heading.current?.focus());
      const said = await listen(source, signal), slots = slotsFor(said.words, said.lines, source.seconds, holds === "wait");
      if (!slots.length) throw new Error("Nobody stops talking in this video, so there is no pause to describe it in. Choose “Picture waits” and try again.");
      if (signal.aborted) return;
      setStage("looking");
      const { sheets, times } = await sheetsOf(source, mostStills);
      const reply = await send<{ summary: string; lines: Described[] }>("/api/describe", json({ language, seconds: source.seconds, sheets, times, slots, lines: said.lines.map(({ text, from, to }) => ({ text, from, to })), about }, signal));
      const next: Work = { language, summary: reply.summary, cues: reply.lines.map((l) => ({ id: ++count, at: slots[l.slot].at, text: l.text, english: l.english, sure: l.sure })) };
      setMade(null); setWork(next);
      await finish(next, said, source, signal);
    });
  }
  function update() {
    if (!work || !source || !heard) return;
    if (work.language !== language) { make(); return; }
    if (!work.cues.length) { setProblem({ at: "make", text: "There is nothing to say yet. Add a description first." }); return; }
    const empty = work.cues.find((c) => !c.text.trim());
    if (empty) { setProblem({ at: "make", text: `The description at ${at(empty.at)} is empty. Write it, or remove it.` }); document.getElementById(`cue${empty.id}`)?.focus(); return; }
    run((signal) => { requestAnimationFrame(() => heading.current?.focus()); return finish(work, heard, source, signal); });
  }

  const edit = (id: number, text: string) => { if (work) { setWork({ ...work, cues: work.cues.map((c) => c.id === id ? { ...c, text, english: "", sure: true } : c) }); setChanged(true); } };
  function remove(cue: Cue) {
    if (!work) return;
    const i = work.cues.indexOf(cue), next = work.cues[i + 1] ?? work.cues[i - 1];
    setWork({ ...work, cues: work.cues.filter((c) => c !== cue) }); setChanged(true);
    setNews(`Removed the description at ${aloud(cue.at)}.`);
    // Focus moves to a neighbour, so a keyboard never loses its place.
    requestAnimationFrame(() => (next ? document.getElementById(`cue${next.id}`) : adding.current)?.focus());
  }
  function insert() {
    if (!work) return;
    const cue: Cue = { id: ++count, at: Math.round((player.current?.currentTime ?? 0) * 100) / 100, text: "", english: "", sure: true };
    setWork({ ...work, cues: [...work.cues, cue].sort((a, b) => a.at - b.at) }); setChanged(true);
    requestAnimationFrame(() => document.getElementById(`cue${cue.id}`)?.focus());
  }

  function save(text: string, kind: "txt" | "vtt") {
    const url = URL.createObjectURL(new Blob([text], { type: kind === "vtt" ? "text/vtt;charset=utf-8" : "text/plain;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: `${source!.name.replace(/\.\w+$/, "")} descriptions.${kind}` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  async function copy() {
    try { await navigator.clipboard.writeText(work!.summary); setNews("Copied the summary."); }
    catch { setProblem({ at: "make", text: "Copying is blocked here. Select the text and copy it yourself." }); }
  }
  async function share() {
    try { await navigator.share({ files: [made!.file] }); }
    catch (error) { if (!(error instanceof Error && error.name === "AbortError")) setProblem({ at: "make", text: "Sharing didn't open. Download the video and share it from there." }); }
  }

  const canShare = Boolean(made && navigator.canShare?.({ files: [made.file] }));
  const limited = problem?.text.startsWith("Rate limit hit. "), wide = source ? source.width > source.height : false;
  const says = (where: Place) => problem?.at === where && <p className="problem" role="alert">{problem.text}</p>;
  const shape = source ? { aspectRatio: `${source.width} / ${source.height}` } : undefined;
  const html = languages[work?.language ?? language].html;
  const waits = made?.plan.holds.reduce((sum, h) => sum + h.long, 0) ?? 0;

  return (
    <>
      <div className="opening">
        <h1>Hear what your video shows</h1>
        <p id="hint">A voice says what&rsquo;s on screen, in the pauses. For people who can&rsquo;t see it, and people who can&rsquo;t look right now.</p>
      </div>
      <p className="hidden" role="status">{news}</p>

      <div className="frame maker">
        <div className="composer">
          <section aria-labelledby="video-title" className="step" data-over={over || undefined}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files[0]); }}>
            <h2 id="video-title">Your video</h2>
            <p className="aside">Up to {longest} seconds. The video stays on your device. Its sound and a few small stills go to Sarvam to be heard and looked at, and aren&rsquo;t kept by Prabhav.</p>
            {source && (
              <div className="watch" data-wide={wide || undefined}>
                <video ref={player} src={source.url} style={shape} playsInline aria-label={`Your video, ${source.name}`} onClick={toggle}
                  onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
                <div className="watch-side">
                  <p className="clip-name" title={source.name}>{source.name}</p>
                  <div className="watch-keys" role="group" aria-label="Playback">
                    <button type="button" className="tool" onClick={() => go(now - 5)} aria-label="Back 5 seconds">&minus;5 s</button>
                    <button type="button" id="play" className="tool" onClick={toggle}><Icon name={playing ? "pause" : "play"} solid={!playing} />{playing ? "Pause" : "Play"}</button>
                    <button type="button" className="tool" onClick={() => go(now + 5)} aria-label="Forward 5 seconds">+5 s</button>
                  </div>
                  <input type="range" min={0} max={source.seconds} step={0.5} value={now} aria-label="Moment in the video" aria-valuetext={`${aloud(now)} of ${aloud(source.seconds)}`}
                    onChange={(e) => { const t = Number(e.target.value); if (player.current) player.current.currentTime = t; setNow(t); }} />
                  <p className="aside time" aria-hidden="true">{at(now)} of {at(source.seconds)}</p>
                </div>
              </div>
            )}
            <input ref={picker} type="file" accept="video/*" hidden onChange={(e) => { add(e.target.files?.[0]); e.target.value = ""; }} />
            <div className="controls">
              <button type="button" id="add-video" className="button light" disabled={busy || opening} onClick={() => picker.current?.click()}><Icon name="add" />{source ? "Use another video" : "Add a video"}</button>
              {!source && <button type="button" className="tool" disabled={busy || opening} onClick={trySample}>Try it with our sample</button>}
            </div>
            <p className="message" role="status">{opening ? "Opening your video…" : ""}</p>
            {says("video")}
          </section>

          {source && (
            <section aria-labelledby="ask-title" className="step">
              <h2 id="ask-title">Ask about your shot</h2>
              <p className="aside" id="ask-help">The answer is about {at(now)}, where your video is now. It comes in the language chosen below.</p>
              <form className="own" onSubmit={(e) => { e.preventDefault(); ask(question); }}>
                <label className="hidden" htmlFor="question">Your question</label>
                <input id="question" type="text" value={question} maxLength={300} placeholder="What do you want to know?" autoComplete="off" aria-describedby="ask-help" onChange={(e) => setQuestion(e.target.value)} />
                <button type="submit" className="button light" aria-disabled={Boolean(asking) || busy}>{asking ? "Looking…" : "Ask"}</button>
              </form>
              <ul className="asks" aria-label="Common questions">{asks.map((q) => <li key={q}><button type="button" className="tool" aria-disabled={Boolean(asking) || busy} onClick={() => ask(q)}>{q}</button></li>)}</ul>
              {says("ask")}
              <div role="log" aria-label="Answers" className="answers">
                {answers.map((a) => (
                  <article key={a.id}>
                    <p className="aside">{a.question} <span className="time">At {at(a.at)}</span></p>
                    <p className="answer" lang={languages[a.language].html}>{a.text}</p>
                    <button type="button" className="tool" aria-pressed={sounding === a.id} onClick={() => hear(a.id, a.text.slice(0, 300), a.language)}><Icon name={sounding === a.id ? "stop" : "sound"} />{sounding === a.id ? "Stop" : "Hear it"}</button>
                  </article>
                ))}
              </div>
            </section>
          )}

          <section aria-labelledby="voice-title" className="step">
            <h2 id="voice-title">The descriptions</h2>
            <label className="about" htmlFor="about">Names and details to get right <small>Optional</small></label>
            <textarea id="about" className="about-text" rows={1} value={about} maxLength={400} disabled={busy} placeholder="My sister Rekha makes filter coffee at our shop in Mysuru" onChange={(e) => { setAbout(e.target.value); }} />
            <div className="setup">
              <Pick label="Language" wide value={language} options={tongues} disabled={busy} onChange={(code) => cast(code, speaker)} />
              <Pick label="Voice of" wide value={speaker} disabled={busy} onChange={(who) => cast(language, who)} options={[{ value: "man", name: "A man" }, { value: "woman", name: "A woman" }]} />
              <Pick label="Read by" wide value={voice} disabled={busy} onChange={(id) => { setVoice(id); setChanged(true); }} options={voices[language][speaker].map((v) => ({ value: v.id, name: v.name }))} />
              <Pick label="If there’s no pause" wide value={holds} disabled={busy} onChange={(way) => { setHolds(way); setChanged(true); }} options={[{ value: "wait", name: "Picture waits" }, { value: "pauses", name: "Pauses only" }]} />
              <button type="button" className="button go" aria-disabled={busy || opening} onClick={() => work ? update() : make()}>{busy ? "Working…" : work ? "Update my video" : "Describe my video"}</button>
            </div>
          </section>
        </div>
      </div>

      <section className="finished" aria-labelledby="finished-title" hidden={!busy && !work && problem?.at !== "make"}>
        <h2 id="finished-title" ref={heading} tabIndex={-1}>{busy ? stages[stage] : limited ? "Rate limit hit" : made && !changed ? "Your described video is ready" : work ? "Your descriptions" : "We couldn’t describe your video"}</h2>
        <p className="message" role="status">{stage === "making" ? "This happens on your device. Keep this page open." : stage === "looking" ? "Every line is checked against the picture a second time." : busy ? "This takes a few seconds." : ""}</p>
        {says("make")}
        <div className="result" hidden={!busy && !work} data-empty={!work || undefined} data-wide={wide || undefined}>
          <div className="phone">
            <canvas ref={canvas} hidden={stage !== "making"} style={shape} role="img" aria-label="Your video, being made" />
            {stage !== "making" && made && <video key={made.url} src={made.url} style={shape} controls playsInline aria-label="Your video with descriptions" onPlay={(e) => { const v = e.currentTarget; takeOver(() => v.pause()); }} />}
            {stage !== "making" && !made && <div className="phone-wait" style={shape}>{busy && <span className="working" aria-hidden="true" />}</div>}
            {stage === "making" && <progress value={part} max={1} aria-label="Making your video" />}
            {made && !busy && !changed && waits > 0.1 && <p className="aside waits">{aloud(waits)} longer than before, because the picture waits for the voice.</p>}
            <div className="controls">
              {busy ? <button type="button" className="tool" onClick={stop}><Icon name="stop" solid />Stop</button> : (
                <>
                  {work && (changed || !made) && <button type="button" className="button" onClick={update}>{made ? "Update the video" : "Finish the video"}</button>}
                  {made && <a className={changed ? "button light" : "button"} href={made.url} download={made.file.name}>Download</a>}
                  {canShare && <button type="button" className="button light" onClick={share}>Share</button>}
                </>
              )}
            </div>
          </div>

          {work && (
            <div className="board">
              {heard && source && <Ribbon words={heard.words} cues={work.cues} seconds={source.seconds} />}
              <h3>What the voice says</h3>
              <p className="aside">Change, remove or add any line, then update the video.</p>
              <ol ref={list} className="new-lines">
                {work.cues.map((cue) => {
                  const i = changed ? -1 : made?.cues.findIndex((c) => c.id === cue.id) ?? -1, placed = made?.plan.placed[i];
                  return (
                    <li key={cue.id}>
                      <button type="button" className="time jump" aria-label={`Go to ${aloud(cue.at)}`} onClick={() => go(cue.at)}>{at(cue.at)}</button>
                      <div className="part">
                        <textarea id={`cue${cue.id}`} rows={1} lang={html} value={cue.text} maxLength={300} disabled={busy} aria-label={`Description at ${aloud(cue.at)}`} aria-describedby={cue.sure ? undefined : `unsure${cue.id}`} onChange={(e) => edit(cue.id, e.target.value)} />
                        {cue.english && work.language !== "en-IN" && <p className="meaning" lang="en">{cue.english}</p>}
                        {!cue.sure && <p className="tight" id={`unsure${cue.id}`}>We aren&rsquo;t sure this is right. Check it, or remove it.</p>}
                        {placed && placed.over > 0.3 && <p className="tight">Talks over the next words for {placed.over.toFixed(1)} seconds. Make it shorter.</p>}
                        <div className="part-keys">
                          <button type="button" className="tool" disabled={busy || !cue.text.trim()} aria-label={`${sounding === cue.id ? "Stop" : "Hear"} the description at ${aloud(cue.at)}`} onClick={() => hear(cue.id, cue.text.trim(), work.language)}><Icon name={sounding === cue.id ? "stop" : "sound"} />{sounding === cue.id ? "Stop" : "Hear it"}</button>
                          <button type="button" className="tool" disabled={busy} aria-label={`Remove the description at ${aloud(cue.at)}`} onClick={() => remove(cue)}><Icon name="bin" />Remove</button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <button ref={adding} type="button" className="tool" disabled={busy} onClick={insert}><Icon name="add" />Add one at {at(now)}</button>

              <h3 className="after">In a few sentences</h3>
              <p className="aside">Paste it as the alt text or the caption of your post.</p>
              <blockquote lang={html}>{work.summary}</blockquote>
              <div className="controls">
                <button type="button" className="tool" onClick={copy}>Copy</button>
                <button type="button" className="tool" onClick={() => save(toText(source!.name, work.summary, work.cues, heard?.lines ?? []), "txt")}>Everything as text</button>
                {made && !changed && <button type="button" className="tool" onClick={() => save(toVtt(made.cues.map((c, i) => ({ ...made.plan.placed[i], text: c.text }))), "vtt")}>Description file (.vtt)</button>}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

/** Where people speak in the video, and where the descriptions sit between them. */
function Ribbon({ words, cues, seconds }: { words: Word[]; cues: Cue[]; seconds: number }) {
  const spans: { from: number; to: number }[] = [];
  for (const w of words) { const last = spans.at(-1); if (last && w.start - last.to < 0.5) last.to = w.end; else spans.push({ from: w.start, to: w.end }); }
  const part = (t: number) => `${(t / seconds) * 100}%`;
  return (
    <div className="ribbon" aria-hidden="true">
      <div>{spans.map((s) => <i key={s.from} style={{ left: part(s.from), width: part(s.to - s.from) }} />)}{cues.map((c) => <b key={c.id} style={{ left: part(c.at) }} />)}</div>
      <p><span><b />Description</span>{spans.length > 0 && <span><i />Someone speaking</span>}</p>
    </div>
  );
}
