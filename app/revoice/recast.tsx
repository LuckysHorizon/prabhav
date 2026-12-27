"use client";

import { useEffect, useRef, useState } from "react";
import type { Cue } from "../../lib/captions.ts";
import { Captions, useCarried, useLeave, WhatNext } from "../finish.tsx";
import { batches, fastest, heardCodes, heardIn, longest, spread, type Heard, type Placed, type Said, type Spoken, type Who } from "../../lib/revoice.ts";
import { emotions, languages, type Emotion, type Language } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { shoot } from "../studio/film.ts";
import { Icon } from "../studio/icons.tsx";
import { Pick, tongues } from "../pick.tsx";
import { clock, quiet } from "../studio/record.ts";
import { explain } from "../studio/stream.ts";
import { clipsOf, openVideo, recast, soundOf, type Clip, type Source, type Under } from "./video.ts";

const stages = { listening: "Listening to your video", writing: "Fitting the words to your video", voicing: "Recording the new voice", making: "Putting it all together" };
type Stage = keyof typeof stages;
/** Everything the finished video was made from. `said` is the video's own words, `lines` what the new voice says. */
type Work = { said: Said[]; from: Heard | undefined; lines: Spoken[]; language: Language; speaker: "man" | "woman"; second?: "man" | "woman" };
type Made = { url: string; file: File; placed: Placed[]; cues: Cue[] };

const feelings: Record<Emotion, string> = {
  warm: "Warm", joyful: "Joyful", cold: "Cold", sad: "Sad", angry: "Angry", afraid: "Afraid", unsure: "Unsure", whisper: "Whisper", shout: "Shout",
};

/** Voices made on this page, so the same words are never paid for twice. */
const made = new Map<string, Promise<Clip[]>>();
export function voiced(lines: Spoken[], language: Language, speaker: "man" | "woman", voice: string): Promise<Clip[]> {
  const body = JSON.stringify({ lines, language, speaker, voice });
  const known = made.get(body);
  if (known) return known;
  const making = (async () => {
    const response = await fetch("/api/revoice/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body });
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "The voice couldn't be made. Try again.");
    const spans = (response.headers.get("X-Lines") ?? "").split(",").map((s) => { const [from, to] = s.split("-").map(Number); return { from, to }; });
    return clipsOf(await response.blob(), spans);
  })();
  made.set(body, making);
  making.catch(() => made.delete(body));
  return making;
}

async function send<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(path, { method: "POST", ...init });
  const reply = await response.json().catch(() => null);
  if (!response.ok || !reply) throw new Error(reply?.error ?? "Something went wrong on our side. Try again.");
  return reply;
}

export function Recast() {
  const [source, setSource] = useState<Source | null>(null);
  const [opening, setOpening] = useState(false);
  const [typed, setTyped] = useState("");
  const [said, setSaid] = useState<Said[] | null>(null);
  const [spokenIn, setSpokenIn] = useState<Heard | "">("");
  const [heard, setHeard] = useState<Heard | undefined>();
  const [language, setLanguage] = useState<Language>("hi-IN");
  const [speaker, setSpeaker] = useState<"man" | "woman">("woman");
  const [voice, setVoice] = useState(voices["hi-IN"].woman[0].id);
  const [people, setPeople] = useState<"1" | "2">("1");
  const [second, setSecond] = useState<{ speaker: "man" | "woman"; voice: string }>({ speaker: "man", voice: voices["hi-IN"].man[0].id });
  const [unsure, setUnsure] = useState(false);
  const [captioned, setCaptioned] = useState(true);
  const [under, setUnder] = useState<Under>("between");
  const [stage, setStage] = useState<Stage | "">("");
  const [part, setPart] = useState(0);
  const [problem, setProblem] = useState<{ at: "video" | "words" | "make"; text: string } | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [video, setVideo] = useState<Made | null>(null);
  const [changed, setChanged] = useState(false);
  const [over, setOver] = useState(false);

  const picker = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const control = useRef<AbortController | null>(null);
  const open = useRef<Source | null>(null);
  open.current = source;
  const busy = stage !== "";

  useEffect(() => () => { control.current?.abort(); open.current?.close(); }, []);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);

  async function add(file: File | undefined) {
    if (!file || busy || opening) return;
    setProblem(null);
    setOpening(true);
    try {
      const next = await openVideo(file);
      open.current?.close();
      setSource(next);
      setSaid(null); setHeard(undefined); setUnsure(false); setWork(null); setVideo(null); setTyped("");
    } catch (error) {
      setProblem({ at: "video", text: explain(error) });
    } finally {
      setOpening(false);
    }
  }

  useCarried(add);
  async function trySample() {
    setProblem(null);
    setOpening(true);
    let file: File | undefined;
    try {
      const response = await fetch("/samples/talk.mp4");
      if (!response.ok) throw new Error("The sample video didn't load. Check your connection and try again.");
      file = new File([await response.blob()], "Tea stall, Hindi AI voice.mp4", { type: "video/mp4" });
    } catch (error) {
      setProblem({ at: "video", text: explain(error) });
    }
    setOpening(false);
    if (!file) return;
    await add(file);
    cast("te-IN", "man");
  }

  function cast(nextLanguage: Language, nextSpeaker: "man" | "woman") {
    setLanguage(nextLanguage);
    setSpeaker(nextSpeaker);
    setVoice(voices[nextLanguage][nextSpeaker][0].id);
    // Two people start as a man and a woman, the easiest pair to tell apart.
    if (nextLanguage !== language || !said) castSecond(nextSpeaker === "man" ? "woman" : "man", nextLanguage, nextSpeaker);
    else if (second.speaker === nextSpeaker) castSecond(second.speaker, nextLanguage, nextSpeaker);
    setChanged(true);
  }

  /** The two never share a voice, or nobody could tell who is talking. */
  function castSecond(who: "man" | "woman", spoken = language, first = speaker) {
    const list = voices[spoken][who];
    setSecond({ speaker: who, voice: (who === first && list[1] ? list[1] : list[0]).id });
    setChanged(true);
  }

  async function run(at: "words" | "make", job: (signal: AbortSignal) => Promise<void>) {
    if (busy) return;
    quiet();
    setProblem(null);
    const mine = new AbortController();
    control.current = mine;
    try { await job(mine.signal); }
    catch (error) { if (!mine.signal.aborted) { console.error(error); setProblem({ at, text: explain(error) }); } }
    finally { if (control.current === mine) { control.current = null; setStage(""); } }
  }
  const stop = () => { control.current?.abort(); control.current = null; setStage(""); };

  async function listen(from: Source, signal: AbortSignal): Promise<{ lines: Said[]; language: Heard | undefined }> {
    setStage("listening");
    const sound = await soundOf(from);
    if (!sound) throw new Error("This video has no sound. Type what it should say.");
    const asked = new URLSearchParams({ ...spokenIn && { language: spokenIn }, ...people === "2" && { people } });
    const reply = await send<{ lines: Said[]; language: Heard | null; people: number }>(`/api/revoice/hear?${asked}`, { body: sound, headers: { "Content-Type": "audio/wav" }, signal });
    setSaid(reply.lines);
    setUnsure(people === "2" && reply.people < 2);
    setHeard(reply.language ?? undefined);
    return { lines: reply.lines, language: reply.language ?? undefined };
  }

  /** Voices the lines and makes the video. Only words that changed are paid for again. */
  async function finish(next: Work, from: Source, signal: AbortSignal) {
    setStage("voicing");
    // Each person is recorded on their own, then every line goes back to its place.
    const clips: Clip[] = [];
    await Promise.all([0, 1].map(async (who) => {
      const mine = next.lines.flatMap((_, i) => (next.second ? next.said[i].who ?? 0 : 0) === who ? [i] : []);
      const made = await Promise.all(batches(mine.map((i) => next.lines[i])).map((group) => who ? voiced(group, next.language, next.second!, second.voice) : voiced(group, next.language, next.speaker, voice)));
      made.flat().forEach((clip, n) => { clips[mine[n]] = clip; });
    }));
    if (signal.aborted) return;
    setStage("making");
    setPart(0);
    const film = await recast({ source: from, said: next.said, lines: next.lines, clips, language: next.language, captioned, under });
    const screen = canvas.current!;
    screen.width = film.width;
    screen.height = film.height;
    const { blob, kind } = await shoot(film, screen, setPart, signal);
    const name = `${from.name.replace(/\.\w+$/, "")} (${languages[next.language].name}).${kind}`;
    setVideo({ url: URL.createObjectURL(blob), file: new File([blob], name, { type: blob.type }), placed: film.placed, cues: film.cues });
    setChanged(false);
  }

  function make() {
    if (busy || opening) return;
    if (!source) { setProblem({ at: "video", text: "Add a video first." }); document.getElementById("add-video")?.focus(); return; }
    run("make", async (signal) => {
      requestAnimationFrame(() => heading.current?.focus());
      setVideo(null);
      let lines = said?.filter((l) => l.text.trim()), from = heard;
      if (!lines?.length) {
        const own = spread(typed, source.seconds);
        if (own.length) { lines = own; from = undefined; }
        else { const reply = await listen(source, signal); lines = reply.lines; from = reply.language; }
      }
      if (signal.aborted) return;
      setStage("writing");
      const two = people === "2" && lines.some((l) => l.who === 1);
      const reply = await send<{ lines: Spoken[] }>("/api/revoice/words", {
        signal, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: lines.map((l) => ({ text: l.text, seconds: Math.max(0.1, l.to - l.from), who: l.who })), from, to: language, speaker, second: two ? second.speaker : undefined }),
      });
      const next: Work = { said: lines, from, lines: reply.lines, language, speaker, second: two ? second.speaker : undefined };
      setWork(next);
      await finish(next, source, signal);
    });
  }

  function update() {
    if (!work || !source) return;
    const empty = work.lines.findIndex((l) => !l.text.trim());
    if (empty >= 0) { setProblem({ at: "make", text: `Line ${empty + 1} is empty. Write what it should say.` }); return; }
    // Another language or speaker needs new words. Anything else only needs a new recording or a new cut.
    if (work.language !== language || work.speaker !== speaker || (work.second && work.second !== second.speaker)) make();
    else run("make", (signal) => finish(work, source, signal));
  }

  const edit = (i: number, next: Partial<Spoken>) => {
    if (!work) return;
    setWork({ ...work, lines: work.lines.map((l, n) => n === i ? { ...l, ...next } : l) });
    setChanged(true);
  };

  async function share() {
    if (!video) return;
    try { await navigator.share({ files: [video.file] }); kept(); }
    catch (error) { if (!(error instanceof Error && error.name === "AbortError")) setProblem({ at: "make", text: "Sharing didn't open. Download the video and share it from there." }); }
  }
  const kept = useLeave(video?.url ?? (work ? "words" : undefined));
  const canShare = Boolean(video && typeof navigator !== "undefined" && navigator.canShare?.({ files: [video.file] }));
  const limited = problem?.text.startsWith("Rate limit hit. ");
  const says = (at: string) => problem?.at === at && <p className="problem" role="alert">{at === "make" && limited ? problem.text.slice(16) : problem.text}</p>;
  const shape = source ? { aspectRatio: `${source.width} / ${source.height}` } : undefined;

  return (
    <>
      <div className="opening">
        <h1>Give your video a new voice</h1>
        <p id="hint">Any video, in any of 11 languages. The new voice says each line where the old one did.</p>
      </div>

      <div className="frame maker">
        <div className="composer">
          <section aria-labelledby="video-title" className="step" data-over={over || undefined}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files[0]); }}>
            <h2 id="video-title">Your video</h2>
            <p className="aside">Up to {longest} seconds. The video never leaves your device. Only its sound and words go to Sarvam. Use one you made, or have permission to change.</p>
            {source && (
              <div className="original" data-wide={source.width > source.height || undefined}>
                <video src={source.url} controls playsInline style={shape} aria-label={`Your video, ${source.name}`} />
                <div><p className="clip-name" title={source.name}>{source.name}</p><p className="aside">{Math.round(source.seconds)} seconds</p></div>
              </div>
            )}
            <input ref={picker} type="file" accept="video/*" hidden onChange={(e) => { add(e.target.files?.[0]); e.target.value = ""; }} />
            <div className="controls">
              <button type="button" id="add-video" className="button light" disabled={busy || opening} onClick={() => picker.current?.click()}><Icon name="add" />{source ? "Use another video" : "Add a video"}</button>
              {!source && <button type="button" className="tool" data-sample disabled={busy || opening} onClick={trySample}>Try it with our sample</button>}
            </div>
            <p className="message" role="status">{opening ? "Opening your video…" : ""}</p>
            {says("video")}
          </section>

          <section aria-labelledby="words-title" className="step">
            <h2 id="words-title">What it says</h2>
            {said ? (
              <>
                <p className="aside">{heard ? `Heard in ${heardIn[heard]}. ` : ""}Correct anything we misheard. The new voice is made from these words.</p>
                {unsure && <p className="aside">We couldn&rsquo;t tell two people apart. Choose who says each line.</p>}
                <ol className="said" data-two={people === "2" || undefined}>
                  {said.map((line, i) => (
                    <li key={`${line.from}-${i}`}>
                      <span className="time">{clock(Math.floor(line.from))}</span>
                      {people === "2" && <Pick<"0" | "1"> label="Said by" hint={`Who says line ${i + 1}`} value={line.who ? "1" : "0"} disabled={busy} options={[{ value: "0", name: "First" }, { value: "1", name: "Second" }]}
                        onChange={(who) => { setSaid(said.map((l, n) => n === i ? { ...l, who: Number(who) as Who } : l)); setWork(null); setVideo(null); }} />}
                      <textarea rows={1} value={line.text} maxLength={300} disabled={busy} aria-label={`Line ${i + 1}, at ${clock(Math.floor(line.from))}`}
                        onChange={(e) => { setSaid(said.map((l, n) => n === i ? { ...l, text: e.target.value } : l)); setWork(null); setVideo(null); }} />
                    </li>
                  ))}
                </ol>
                <div className="controls"><button type="button" className="tool" disabled={busy} onClick={() => { setTyped(said.map((l) => l.text).join("\n")); setSaid(null); setHeard(undefined); }}>Write it as one text instead</button></div>
              </>
            ) : (
              <>
                <p className="aside" id="words-help">Leave this empty and Prabhav listens to the video. Or type it yourself, in any language.</p>
                <textarea value={typed} maxLength={4000} disabled={busy} aria-labelledby="words-title" aria-describedby="words-help" placeholder="One sentence after another, in the order they&rsquo;re said" onChange={(e) => setTyped(e.target.value)} />
                {!typed.trim() && (
                  <div className="setup">
                    <Pick<Heard | ""> label="Spoken in" value={spokenIn} disabled={busy} onChange={setSpokenIn}
                      options={[{ value: "", name: "Find out for me" }, ...heardCodes.map((value) => ({ value, name: heardIn[value] }))]} />
                    <Pick<"1" | "2"> label="Who talks" wide value={people} disabled={busy} onChange={setPeople} options={[{ value: "1", name: "One person" }, { value: "2", name: "Two people" }]} />
                    <button type="button" className="button light" disabled={busy || !source} onClick={() => source && run("words", async (signal) => { await listen(source, signal); })}><Icon name="mic" />{stage === "listening" ? "Listening…" : "Listen now and show me"}</button>
                  </div>
                )}
              </>
            )}
            {says("words")}
          </section>

          <section aria-labelledby="voice-title" className="step">
            <h2 id="voice-title">The new voice</h2>
            <div className="setup">
              <Pick label="Speaks" wide value={language} options={tongues} disabled={busy} onChange={(code) => cast(code, speaker)} />
              <Pick label={people === "2" ? "First person" : "Voice of"} value={speaker} disabled={busy} onChange={(who) => cast(language, who)} options={[{ value: "man", name: "A man" }, { value: "woman", name: "A woman" }]} />
              <Pick label="Performed by" value={voice} disabled={busy} onChange={(id) => { setVoice(id); setChanged(true); }} options={voices[language][speaker].map((v) => ({ value: v.id, name: v.name }))} />
              {people === "2" && <>
                <Pick label="Second person" value={second.speaker} disabled={busy} onChange={(who) => castSecond(who)} options={[{ value: "man", name: "A man" }, { value: "woman", name: "A woman" }]} />
                <Pick label="Performed by" hint="Who performs the second person" value={second.voice} disabled={busy} onChange={(id) => { setSecond({ ...second, voice: id }); setChanged(true); }} options={voices[language][second.speaker].map((v) => ({ value: v.id, name: v.name }))} />
              </>}
              <Pick<Under> label="Original sound" wide value={under} disabled={busy} onChange={(way) => { setUnder(way); setChanged(true); }}
                options={[{ value: "between", name: "Between the lines" }, { value: "under", name: "Quietly underneath" }, { value: "off", name: "Off" }]} />
              <label className="tick"><input type="checkbox" checked={captioned} disabled={busy} onChange={(e) => { setCaptioned(e.target.checked); setChanged(true); }} /><span>Captions</span></label>
              <button type="button" className="button go" aria-disabled={busy || opening} onClick={() => work && video ? update() : make()}>{busy ? "Working…" : work && video ? "Update my video" : "Make my video"}</button>
            </div>
          </section>
        </div>
      </div>

      <section className="finished" aria-labelledby="finished-title" hidden={!(busy && stage !== "listening") && !work && problem?.at !== "make"}>
        <h2 id="finished-title" ref={heading} tabIndex={-1}>{busy ? stages[stage] : limited ? "Rate limit hit" : video && !changed ? "Your video is ready" : work ? "Your video" : "We couldn’t finish your video"}</h2>
        <p className="message" role="status">
          {stage === "making" ? "This happens on your device. Keep this page open." : stage === "voicing" ? people === "2" ? "Each person is performed in their own voice." : "One performance for the whole video, so it sounds like one person." : busy ? "This takes a few seconds." : ""}
        </p>
        {says("make")}
        <div className="result" hidden={!busy && !work} data-empty={!work || undefined} data-wide={source && source.width > source.height || undefined}>
          <div className="phone">
            <canvas ref={canvas} hidden={stage !== "making"} style={shape} role="img" aria-label="Your video, being made" />
            {stage !== "making" && video && <video key={video.url} src={video.url} style={shape} controls playsInline aria-label="Your video with its new voice" />}
            {stage !== "making" && !video && <div className="phone-wait" style={shape}>{busy && <span className="working" aria-hidden="true" />}</div>}
            {stage === "making" && <progress value={part} max={1} aria-label="Making your video" />}
            <div className="controls">
              {busy ? <button type="button" className="tool" onClick={stop}><Icon name="stop" solid />Stop</button> : (
                <>
                  {work && (changed || !video) && <button type="button" className="button" onClick={update}>{video ? "Update the video" : "Finish the video"}</button>}
                  {video && <a className={changed ? "button light" : "button"} href={video.url} download={video.file.name}>Download</a>}
                  {canShare && <button type="button" className="button light" onClick={share}>Share</button>}
                  {video && !changed && <Captions cues={video.cues} video={video.file.name} />}
                </>
              )}
            </div>
            {video && !changed && !busy && <WhatNext file={video.file} here="revoice" />}
          </div>

          {work && (
            <div className="board">
              <p className="aside">Change any line or how it&rsquo;s said, then update the video.</p>
              <ol className="new-lines">
                {work.lines.map((line, i) => {
                  const placed = !changed ? video?.placed[i] : undefined;
                  return (
                    <li key={i}>
                      <span className="time">{clock(Math.floor(work.said[i].from))}</span>
                      <div className="part">
                        <textarea rows={1} lang={languages[work.language].html} value={line.text} maxLength={300} disabled={busy} aria-label={`New line ${i + 1}`} onChange={(e) => edit(i, { text: e.target.value })} />
                        {work.said[i].text !== line.text && <p className="meaning">{work.said[i].text}</p>}
                        <Pick label="Feeling" hint={`Feeling of line ${i + 1}`} value={line.emotion} disabled={busy} onChange={(emotion) => edit(i, { emotion })} options={emotions.map((value) => ({ value, name: feelings[value] }))} />
                        {placed && placed.speed >= fastest - 0.01 && <p className="tight">{placed.late > 0.3 ? i === work.lines.length - 1 ? "Too long for the end of the video, so the last picture stays a little longer. Make it shorter." : "Too long for its moment, so the next line starts late. Make it shorter." : "Said fast to fit. Make it shorter for a calmer pace."}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
