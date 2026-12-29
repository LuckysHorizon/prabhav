"use client";

import { VoicePick } from "../cast.tsx";
import { useEffect, useRef, useState } from "react";
import { toText, toVtt, type Plan } from "../../lib/describe.ts";
import { batches, longest, type Narration, type Word } from "../../lib/revoice.ts";
import { languages, type Language } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { useCarried, useLeave, WhatNext } from "../finish.tsx";
import { json, send } from "../editor/jobs.ts";
import Link from "next/link";
import { Pick, tongues } from "../pick.tsx";
import { voiced } from "../revoice/recast.tsx";
import { openVideo, type Source } from "../revoice/video.ts";
import { Extras } from "../studio/extras.tsx";
import { Icon } from "../studio/icons.tsx";
import { clock, quiet, takeOver, wavOf } from "../studio/record.ts";
import { explain } from "../studio/stream.ts";
import { stillsAt } from "./film.ts";
import { hearVideo, makeVideo, newId, previewMix, recordCues, writeCues, type Cue, type Heard } from "./work.ts";
import { DescribeShow } from "../show/show.tsx";
import { Making } from "../show/making.tsx";

const stages = { listening: "Listening for the pauses", looking: "Looking at the picture", voicing: "Recording the descriptions", making: "Putting it all together" };
type Stage = keyof typeof stages;
type Work = { cues: Cue[]; summary: string; language: Language };
type Made = { url: string; file: File; plan: Plan; cues: Cue[] };
type Answer = { id: number; at: number; question: string; text: string; language: Language };
type Place = "video" | "ask" | "make";

const asks = ["Is my face in the frame?", "Is it too dark?", "What is behind me?", "Read the words on the screen"];
const at = (t: number) => clock(Math.floor(t));
/** "1 minute 5 seconds", since a screen reader says "1:05" as a time of day. */
const aloud = (t: number) => { const s = Math.floor(t), m = Math.floor(s / 60), n = (c: number, w: string) => `${c} ${w}${c === 1 ? "" : "s"}`; return m ? `${n(m, "minute")} ${n(s % 60, "second")}` : n(s, "second"); };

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
  const [narration, setNarration] = useState<Narration>("warm");
  const [preview, setPreview] = useState<{ url: string; plan: Plan } | null>(null);
  const [backup, setBackup] = useState(false);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);
  const [changed, markChanged] = useState(false);
  function invalidate() { quiet(); setPreview(null); setBackup(false); markChanged(true); }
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
      setPreview(null); setBackup(false); setSource(next); setHeard(null); setWork(null); setMade(null); setAnswers([]); setAbout(""); setNow(0);
      setNews(`${file.name} is open. It is ${aloud(next.seconds)} long.`);
      // The button that was pressed may be gone now, and a keyboard needs somewhere to be.
      requestAnimationFrame(() => document.getElementById("play")?.focus({ preventScroll: true }));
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
    if (file) await add(file);
  }

  function cast(nextLanguage: Language, nextSpeaker: "man" | "woman") {
    setLanguage(nextLanguage); setSpeaker(nextSpeaker); setVoice(voices[nextLanguage][nextSpeaker][0].id); invalidate();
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
    const mine = new Audio(), stop = () => { mine.pause(); if (mine.src) URL.revokeObjectURL(mine.src); if (sound.current === mine) { sound.current = null; setSounding(null); } };
    sound.current = mine;
    takeOver(stop);
    try {
      const own = spoken === language, who = own ? speaker : "woman", [clip] = (await Promise.all(batches([{ text, emotion: "warm" as const }]).map((b) => voiced(b, spoken, who, own ? voice : voices[spoken].woman[0].id, id > 0 ? narration : undefined))))[0];
      if (sound.current !== mine) return;
      if (clip.backup) setNews("Playing a backup voice without expressive direction.");
      const url = URL.createObjectURL(wavOf(clip.sound, clip.hz));
      mine.src = url;
      mine.onended = stop;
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
      setAnswers((all) => [{ id: -newId(), at: moment, question: wish, text: answer, language }, ...all].slice(0, 12));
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
    const found = await hearVideo(from, signal);
    setHeard(found);
    return found;
  }

  /** Records the lines and makes the video. Lines are recorded in groups, and only a group that changed is paid for again. */
  async function finish(next: Work, said: Heard, from: Source, signal: AbortSignal, audioOnly = false) {
    setPreview(null); setStage("voicing");
    const cues = [...next.cues].sort((a, b) => a.at - b.at);
    const clips = await recordCues(cues, { language: next.language, speaker, voice, narration });
    if (signal.aborted) return;
    setBackup(clips.some(c => c.backup));
    if (audioOnly) {
      const { film, plan } = await previewMix(from, said, cues, clips, holds === "wait");
      film.done?.();
      if (signal.aborted) return;
      const left = film.audio.getChannelData(0), right = film.audio.getChannelData(1);
      const mono = Float32Array.from(left, (v, i) => (v + right[i]) / 2);
      setPreview({ url: URL.createObjectURL(wavOf(mono, film.audio.sampleRate)), plan });
      setNews("Preview ready. Play the descriptions with the original audio.");
      return;
    }
    setStage("making"); setPart(0);
    const { blob, kind, plan } = await makeVideo(from, said, cues, clips, holds === "wait", canvas.current!, setPart, signal), name = `${from.name.replace(/\.\w+$/, "")} (described in ${languages[next.language].name}).${kind}`;
    setMade({ url: URL.createObjectURL(blob), file: new File([blob], name, { type: blob.type }), plan, cues });
    markChanged(false);
    setNews("Your described video is ready.");
  }

  function make() {
    if (!source) { setProblem({ at: "video", text: "Add a video first." }); document.getElementById("add-video")?.focus(); return; }
    run(async (signal) => {
      requestAnimationFrame(() => heading.current?.focus());
      const said = await listen(source, signal);
      if (signal.aborted) return;
      setStage("looking");
      const written = await writeCues(source, said, { language, about, waits: holds === "wait" }, signal);
      if (!written) throw new Error("Nobody stops talking in this video, so there is no pause to describe it in. Choose “Picture waits” and try again.");
      const next: Work = { language, ...written };
      setMade(null); setWork(next);
      await finish(next, said, source, signal);
    });
  }
  function update(audioOnly = false) {
    if (!work || !source || !heard) return;
    if (work.language !== language) { make(); return; }
    if (!work.cues.length) { setProblem({ at: "make", text: "There is nothing to say yet. Add a description first." }); return; }
    const empty = work.cues.find((c) => !c.text.trim());
    if (empty) { setProblem({ at: "make", text: `The description at ${at(empty.at)} is empty. Write it, or remove it.` }); document.getElementById(`cue${empty.id}`)?.focus(); return; }
    run((signal) => { requestAnimationFrame(() => heading.current?.focus()); return finish(work, heard, source, signal, audioOnly); });
  }

  const edit = (id: number, text: string) => { if (work) { setWork({ ...work, cues: work.cues.map((c) => c.id === id ? { ...c, text, english: "", sure: true } : c) }); invalidate(); } };
  function remove(cue: Cue) {
    if (!work) return;
    const i = work.cues.indexOf(cue), next = work.cues[i + 1] ?? work.cues[i - 1];
    setWork({ ...work, cues: work.cues.filter((c) => c !== cue) }); invalidate();
    setNews(`Removed the description at ${aloud(cue.at)}.`);
    // Focus moves to a neighbour, so a keyboard never loses its place.
    requestAnimationFrame(() => (next ? document.getElementById(`cue${next.id}`) : adding.current)?.focus());
  }
  function insert() {
    if (!work) return;
    const cue: Cue = { id: newId(), at: Math.round((player.current?.currentTime ?? 0) * 100) / 100, text: "", english: "", sure: true };
    setWork({ ...work, cues: [...work.cues, cue].sort((a, b) => a.at - b.at) }); invalidate();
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
    try { await navigator.share({ files: [made!.file] }); kept(); }
    catch (error) { if (!(error instanceof Error && error.name === "AbortError")) setProblem({ at: "make", text: "Sharing didn't open. Download the video and share it from there." }); }
  }

  const kept = useLeave(made?.url ?? (work || about.trim() || (source && !source.name.startsWith("Tea stall,")) ? "words" : undefined));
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
        <Link className="button light to-saathi" href="/saathi"><Icon name="mic" />Do it by talking, with Saathi</Link>
      </div>
      <DescribeShow />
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
              {!source && <p className="drop-say"><span><Icon name="film" /></span>Drag your video here, or</p>}
              <button type="button" id="add-video" className={source ? "button light" : "button first"} disabled={busy || opening} onClick={() => picker.current?.click()}><Icon name="add" />{source ? "Use another video" : "Add a video"}</button>
              {!source && <button type="button" className="tool" data-sample disabled={busy || opening} onClick={trySample}>Try it with our sample</button>}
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
            <div className="setup">
              <Pick label="Language" wide value={language} options={tongues} disabled={busy} onChange={(code) => cast(code, speaker)} />
              <Pick label="Voice of" wide value={speaker} disabled={busy} onChange={(who) => cast(language, who)} options={[{ value: "man", name: "A man" }, { value: "woman", name: "A woman" }]} />
              <Extras says="Names, reading voice and pauses" needed={/Picture waits/.test(problem?.text ?? "")}>
            <label className="about" htmlFor="about">Names and details to get right <small>Optional</small></label>
            <textarea id="about" className="about-text" rows={1} value={about} maxLength={400} disabled={busy} placeholder="My sister Rekha makes filter coffee at our shop in Mysuru" onChange={(e) => { setAbout(e.target.value); }} />
              <div className="setup">
              <VoicePick label="Read by" language={language} speaker={speaker} value={voice} disabled={busy} onChange={(id) => { setVoice(id); invalidate(); }} />
              <Pick<Narration> label="Narration" wide value={narration} disabled={busy} onChange={value => { setNarration(value); invalidate(); }} options={[
                { value: "neutral", name: "Neutral", note: "Plain reading" },
                { value: "warm", name: "Warm", note: "Friendly" },
                { value: "energetic", name: "Energetic", note: "Brisk" }
              ]} />
              <Pick label="If there’s no pause" wide value={holds} disabled={busy} onChange={(way) => { setHolds(way); invalidate(); }} options={[{ value: "wait", name: "Picture waits" }, { value: "pauses", name: "Pauses only" }]} />
              </div></Extras>
              <button type="button" className="button go" aria-disabled={busy || opening} onClick={() => work ? update() : make()}>{busy ? "Working…" : work ? "Update my video" : "Describe my video"}</button>
            </div>
          </section>
        </div>
      </div>

      <section className="finished" aria-labelledby="finished-title" hidden={!busy && !work && problem?.at !== "make"}>
        <h2 id="finished-title" ref={heading} tabIndex={-1}>{busy ? stages[stage] : limited ? "Rate limit hit" : made && !changed ? "Your described video is ready" : work ? "Your descriptions" : "We couldn’t describe your video"}</h2>
        <p className="message" role="status">{stage === "making" ? "This happens on your device. Keep this page open." : stage === "looking" ? "Every line is checked against the picture a second time." : busy ? "This takes a few seconds." : ""}</p>
        {says("make")}
        {!busy && backup && <p role="status">A backup voice read some descriptions without expressive direction.</p>}
        {!busy && work?.language === language && <div className="mix-preview">
          <button type="button" className="button light" onClick={() => update(true)}>Preview with original audio</button>
          {preview && <>
            <audio controls src={preview.url} aria-label="Descriptions with original audio" onPlay={e => { const player = e.currentTarget; takeOver(() => player.pause()); }} />
            <p className="aside" role="status">{preview.plan.holds.length
              ? `Picture waits ${preview.plan.holds.reduce((sum,h) => sum+h.long,0).toFixed(2)} seconds in total so the descriptions finish before dialogue resumes.`
              : preview.plan.placed.some(p => p.over > 0) ? "Some lines exceed their pauses. Shorten them or choose Picture waits." : "All descriptions fit without holding the picture."}</p>
          </>}
        </div>}
        <div className="result" hidden={!busy && !work} data-empty={!work || undefined} data-wide={wide || undefined}>
          <div className="phone">
            <canvas ref={canvas} hidden={stage !== "making"} style={shape} role="img" aria-label="Your video, being made" />
            {stage !== "making" && made && !changed && <video key={made.url} src={made.url} style={shape} controls playsInline aria-label="Your video with descriptions" onPlay={(e) => { const v = e.currentTarget; takeOver(() => v.pause()); }} />}
            {stage !== "making" && changed && source && !busy ? <video src={source.url} controls playsInline style={shape} aria-label="Original video before updates" onPlay={e => { const video = e.currentTarget; takeOver(() => video.pause()); }} /> : stage !== "making" && (!made || changed) && <div className="phone-wait" style={shape}>{stage && <Making now={stages[stage]} word="Describing" beside={wide} />}</div>}
            {stage === "making" && <progress value={part} max={1} aria-label="Making your video" />}
            {made && !busy && !changed && waits > 0.1 && <p className="aside waits">{aloud(waits)} longer than before, because the picture waits for the voice.</p>}
            {changed && made && !busy && <p className="aside">Showing the original. Update the video to apply your changes.</p>}
            <div className="controls">
              {busy ? <button type="button" className="tool" onClick={stop}><Icon name="stop" solid />Stop</button> : (
                <>
                  {work && (changed || !made) && <button type="button" className="button" onClick={() => update()}>{made ? "Update the video" : "Finish the video"}</button>}
                  {made && !changed && <a className="button" href={made.url} download={made.file.name}>Download</a>}
                  {!changed && canShare && <button type="button" className="button light" onClick={share}>Share</button>}
                </>
              )}
            </div>
            {made && !changed && !busy && <WhatNext file={made.file} here="describe" />}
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
