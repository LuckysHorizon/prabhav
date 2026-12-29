"use client";

import { VoicePick } from "../cast.tsx";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Cue } from "../../lib/captions.ts";
import { Captions, useLeave, WhatNext } from "../finish.tsx";
import { enough, ideasFor } from "../../lib/ideas.ts";
import { places, placesIn, type PlaceId } from "../../lib/places.ts";
import type { Script } from "../../lib/short.ts";
import { fromCuts, fromLines, templateIds, templates, type Pick as Shot, type Slot, type TemplateId } from "../../lib/templates.ts";
import { languageCodes, languages, type Language } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { shoot } from "../studio/film.ts";
import { ActorVoice } from "../studio/actor.tsx";
import { Pick, tongues } from "../pick.tsx";
import { Extras } from "../studio/extras.tsx";
import { Icon } from "../studio/icons.tsx";
import { setMine, useMine } from "../studio/mine.ts";
import { quiet } from "../studio/record.ts";
import { getSound } from "../studio/sound.ts";
import { explain } from "../studio/stream.ts";
import { contactSheets, high, mostClips, readClip, readTiming, tall, type Clip } from "./clips.ts";
import { edit } from "./edit.ts";
import { lengthOf, Rhythm } from "./track.tsx";
import { ShortsShow } from "../show/show.tsx";
import { Making } from "../show/making.tsx";

const stages = { looking: "Looking through your clips", writing: "Choosing shots and writing the words", voicing: "Recording the voice", cutting: "Cutting your Short" };
type Stage = keyof typeof stages;
type Choice = TemplateId | "video" | "own";
type Work = { slots: Slot[]; script: Script; picks: Shot[][]; screens: string[]; voice: string };
type Video = { url: string; file: File; seconds: number; cues: Cue[] };

const ownExample = "Hook: ask a question, 3 sec\nThe problem: show what goes wrong, 5 sec\nThe fix: how you solved it, 6 sec\nLast line: leave them smiling, 3 sec";
const sample = {
  files: ["street", "kettle", "glasses", "night"],
  idea: "Yadagiri's tea stall near the bus stand in Warangal. He opens at 4:30 every morning, before the first bus, and still uses his mother's brass kettle. One tea is ten rupees.",
};

export function Maker() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [reading, setReading] = useState(0);
  const [choice, setChoice] = useState<Choice>("shop");
  const [timing, setTiming] = useState<{ name: string; cuts: number[]; length: number } | null>(null);
  const [own, setOwn] = useState("");
  const [idea, setIdea] = useState("");
  const [language, setLanguage] = useState<Language>("te-IN");
  const [speaker, setSpeaker] = useState<"man" | "woman">("man");
  const [place, setPlace] = useState<PlaceId>("everyday");
  const [stage, setStage] = useState<Stage | "">("");
  const [part, setPart] = useState(0);
  const [problem, setProblem] = useState<{ at: "clips" | "template" | "idea" | "make"; text: string } | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [video, setVideo] = useState<Video | null>(null);
  const [changed, setChanged] = useState(false);
  const [captioned, setCaptioned] = useState(true);
  const [natural, setNatural] = useState(false);
  const [note, setNote] = useState("");
  const [picking, setPicking] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const mine = useMine();
  // Someone who has lent their voice almost always wants to hear it.
  const [self, setSelf] = useState(true);
  const [lending, setLending] = useState(false);
  const lend = useRef<HTMLButtonElement>(null);

  const picker = useRef<HTMLInputElement>(null);
  const timer = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const control = useRef<AbortController | null>(null);
  const open = useRef<Clip[]>([]);
  open.current = clips;
  const busy = stage !== "";

  const slots = useMemo((): Slot[] =>
    choice === "video" ? timing ? fromCuts(timing.cuts, timing.length) : [] : choice === "own" ? fromLines(own) : templates[choice].slots,
  [choice, timing, own]);

  useEffect(() => () => { control.current?.abort(); open.current.forEach((c) => c.close()); }, []);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);

  async function add(files: File[]) {
    setProblem(null);
    const room = mostClips - open.current.length;
    const wanted = files.filter((f) => /^(video|image)\//.test(f.type) || /\.(mp4|mov|webm|mkv|m4v)$/i.test(f.name)).slice(0, room);
    const troubles: string[] = [];
    if (files.length > room) troubles.push(`A Short can use up to ${mostClips} clips, so we took the first ${room}.`);
    else if (wanted.length < files.length) troubles.push("Only videos and pictures can be added.");
    setReading((n) => n + wanted.length);
    // One at a time: opening many videos together can exhaust a phone.
    for (const file of wanted) {
      try { const clip = await readClip(file); setClips((all) => [...all, clip]); }
      catch (error) { troubles.push(explain(error)); }
      setReading((n) => n - 1);
    }
    if (troubles.length) setProblem({ at: "clips", text: troubles.join(" ") });
  }

  async function trySample() {
    setProblem(null);
    setReading(1);
    try {
      const files = await Promise.all(sample.files.map(async (name) => {
        const response = await fetch(`/samples/${name}.mp4`);
        if (!response.ok) throw new Error("The sample clips didn't load. Check your connection and try again.");
        return new File([await response.blob()], `${name}.mp4`, { type: "video/mp4" });
      }));
      setReading(0);
      if (!idea.trim()) setIdea(sample.idea);
      setChoice("shop");
      setLanguage("te-IN");
      setPlace("telangana");
      await add(files);
    } catch (error) {
      setReading(0);
      setProblem({ at: "clips", text: explain(error) });
    }
  }

  async function copyTiming(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    setReading((n) => n + 1);
    try { setTiming({ name: file.name, ...await readTiming(file) }); setChoice("video"); }
    catch (error) { setProblem({ at: "template", text: explain(error) }); }
    finally { setReading((n) => n - 1); }
  }

  function remove(id: string) {
    clips.find((c) => c.id === id)?.close();
    setClips(clips.filter((c) => c.id !== id));
    // Shots point at clips by position, so the old cut no longer holds.
    setWork(null);
    setVideo(null);
    requestAnimationFrame(() => document.getElementById("add-clips")?.focus());
  }

  /** Voices and cuts. The voice is only paid for when it has not been heard before. */
  async function make(next: Work, signal: AbortSignal) {
    setStage("voicing");
    const sound = await getSound(next.script.take, mine?.key === next.voice ? { key: mine.key, actor: mine } : { key: next.voice });
    if (signal.aborted) return;
    setStage("cutting");
    setPart(0);
    const cut = await edit({ slots: next.slots, take: next.script.take, sound, picks: next.picks, screens: next.screens, clips: open.current, captioned, natural });
    const screen = canvas.current!;
    screen.width = tall;
    screen.height = high;
    const { blob, kind } = await shoot(cut, screen, setPart, signal);
    setVideo({ url: URL.createObjectURL(blob), file: new File([blob], `prabhav-short.${kind}`, { type: blob.type }), seconds: cut.seconds, cues: cut.cues });
    setChanged(false);
  }

  async function run(job: (signal: AbortSignal) => Promise<void>) {
    if (busy) return;
    quiet();
    setProblem(null);
    setPicking(null);
    const mine = new AbortController();
    control.current = mine;
    try { await job(mine.signal); }
    catch (error) { if (!mine.signal.aborted) { console.error(error); setProblem({ at: "make", text: explain(error) }); } }
    finally { if (control.current === mine) { control.current = null; setStage(""); } }
  }

  function write(request?: string) {
    if (busy || reading) return;
    if (!clips.length) { setProblem({ at: "clips", text: "Add at least one clip or picture first." }); document.getElementById("add-clips")?.focus(); return; }
    if (!slots.length) { setProblem({ at: "template", text: choice === "video" ? "Choose the video whose timing you want to copy." : "Write at least one part for your template." }); document.getElementById("template-more")?.focus(); return; }
    if (!enough(idea)) {
      setProblem({ at: "idea", text: idea.trim() ? "Add a few more words, then press Make my Short." : "One thing left: tap an idea below, or write your own." });
      area.current?.focus({ preventScroll: true });
      area.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    run(async (signal) => {
      setStage("looking");
      setVideo(null);
      requestAnimationFrame(() => heading.current?.focus({ preventScroll: false }));
      const { sheets, frames } = contactSheets(clips, 48);
      setStage("writing");
      const template = choice === "video" ? { cuts: timing!.cuts, length: timing!.length } : choice === "own" ? { lines: own } : { id: choice };
      const response = await fetch("/api/short", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal,
        body: JSON.stringify({ idea, language, speaker, place, template, sheets, frames, change: request && work ? { note: request, before: work.script.parts.map((p) => p.say) } : undefined }),
      });
      const reply = await response.json().catch(() => null);
      if (!response.ok || !reply) throw new Error(reply?.error ?? "Something went wrong on our side. Try again.");
      const script = reply as Script;
      const next: Work = {
        slots, script, screens: script.parts.map((p) => p.screen),
        picks: script.parts.map((p) => p.frames.map((n) => frames[n - 1])),
        voice: mine && self ? mine.key : work && work.voice !== mine?.key && work.script.take.language === language && work.script.take.speaker === speaker ? work.voice : voices[language][speaker][0].id,
      };
      setWork(next);
      setNote("");
      await make(next, signal);
    });
  }

  const ideas = ideasFor(choice), ready = ideas.includes(idea);
  function tapIdea(text: string) {
    setIdea(text);
    if (problem?.at === "idea") setProblem(null);
  }

  const change = (next: Partial<Work>) => { if (work) { setWork({ ...work, ...next }); setChanged(true); } };
  /** A removed voice can't be used again, so the Short goes back to one of ours. */
  function castVoice(key: string | undefined) {
    setSelf(Boolean(key));
    if (!work) return;
    const { language: spoken, speaker: who } = work.script.take;
    change({ voice: key ?? voices[spoken][who][0].id });
  }
  const pickVoice = (key: string) => { setSelf(key === mine?.key); change({ voice: key }); };
  const update = () => work && run((signal) => make(work, signal));

  async function send() {
    if (!video) return;
    try { await navigator.share({ files: [video.file] }); kept(); }
    catch (error) { if (!(error instanceof Error && error.name === "AbortError")) setProblem({ at: "make", text: "Sharing didn't open. Download the Short and share it from there." }); }
  }
  const kept = useLeave(video?.url ?? (work || idea.trim() && idea !== sample.idea || clips.some((c) => !sample.files.some((name) => c.name.startsWith(name))) ? "words" : undefined));
  const canShare = Boolean(video && typeof navigator !== "undefined" && navigator.canShare?.({ files: [video.file] }));
  const stillAt = (pick: Shot) => clips[pick.clip]?.stills.find((s) => s.at === pick.at) ?? clips[pick.clip]?.stills[0];
  const limited = problem?.at === "make" && problem.text.startsWith("Rate limit hit. ");
  const says = (at: string) => problem?.at === at && <p className="problem" role="alert">{limited ? problem.text.slice(16) : problem.text}</p>;

  return (
    <>
      <div className="opening">
        <h1>Drop in your clips. Get a finished Short.</h1>
        <p id="hint">Pick a template. Prabhav chooses the shots, writes the words, performs them and makes every cut.</p>
      </div>
      <ShortsShow />

      <div className="frame maker">
        <div className="composer">
          <section aria-labelledby="clips-title" className="step" data-over={over || undefined}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) add([...e.dataTransfer.files]); }}>
            <h2 id="clips-title">Your clips</h2>
            <p className="aside">Up to {mostClips} videos or pictures, in any order. The files stay on your device. Small stills from them go to Sarvam so the words fit the pictures.</p>
            {clips.length > 0 && (
              <ul className="clips">
                {clips.map((clip, i) => (
                  <li key={clip.id}>
                    <img src={clip.stills[Math.floor(clip.stills.length / 2)].url} alt="" />
                    <div>
                      <p className="clip-name" title={clip.name}>{clip.name}</p>
                      <p className="aside">{clip.footage.still ? "Picture" : `${Math.round(clip.footage.seconds)} seconds`}</p>
                      <input type="text" value={clip.note} maxLength={160} disabled={busy} placeholder="Add a note" aria-label={`Note for clip ${i + 1}, ${clip.name}`}
                        onChange={(e) => setClips(clips.map((c) => c.id === clip.id ? { ...c, note: e.target.value } : c))} />
                      <button type="button" className="tool" disabled={busy} aria-label={`Remove clip ${i + 1}, ${clip.name}`} onClick={() => remove(clip.id)}>Remove</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <input ref={picker} type="file" accept="video/*,image/*" multiple hidden onChange={(e) => { add([...e.target.files ?? []]); e.target.value = ""; }} />
            <div className="controls">
              {!clips.length && !reading && <p className="drop-say"><span><Icon name="film" /></span>Drag your clips here, or</p>}
              {clips.length < mostClips && <button type="button" id="add-clips" className={clips.length ? "button light" : "button first"} disabled={busy} onClick={() => picker.current?.click()}><Icon name="add" />{clips.length ? "Add more" : "Add clips"}</button>}
              {!clips.length && !reading && <button type="button" className="tool" data-sample disabled={busy} onClick={trySample}>Try it with our sample clips</button>}
            </div>
            <p className="message" role="status">{reading ? "Looking through your video…" : ""}</p>
            {says("clips")}
          </section>

          <section aria-labelledby="template-title" className="step">
            <h2 id="template-title">Template</h2>
            <fieldset className="templates" disabled={busy} aria-labelledby="template-title">
              {templateIds.map((id) => (
                <label key={id}>
                  <input type="radio" name="template" checked={choice === id} onChange={() => setChoice(id)} />
                  <span className="template">
                    <strong>{templates[id].name}<small>about {lengthOf(templates[id].slots)} sec</small></strong>
                    <span>{templates[id].use}</span>
                    <Rhythm slots={templates[id].slots} />
                  </span>
                </label>
              ))}
              <label>
                <input type="radio" name="template" checked={choice === "video"} onChange={() => setChoice("video")} />
                <span className="template">
                  <strong>Copy a video&rsquo;s timing</strong>
                  <span>{timing ? `${timing.name}, ${timing.cuts.length + 1} shots` : "Bring a Short you like the pace of"}</span>
                  {timing && <Rhythm slots={fromCuts(timing.cuts, timing.length)} />}
                </span>
              </label>
              <label>
                <input type="radio" name="template" checked={choice === "own"} onChange={() => { setChoice("own"); if (!own) setOwn(ownExample); }} />
                <span className="template">
                  <strong>Write your own</strong>
                  <span>One part on each line</span>
                  {own && <Rhythm slots={fromLines(own)} />}
                </span>
              </label>
            </fieldset>
            {choice === "video" && (
              <div className="template-more">
                <input ref={timer} type="file" accept="video/*" hidden onChange={(e) => { copyTiming(e.target.files?.[0]); e.target.value = ""; }} />
                <button type="button" id="template-more" className="button light" disabled={busy || reading > 0} onClick={() => timer.current?.click()}>{timing ? "Choose another video" : "Choose the video"}</button>
                <p className="aside">We copy only when it cuts. Its pictures, words and sound are not used, and it never leaves your device.</p>
              </div>
            )}
            {choice === "own" && (
              <label className="field template-more">
                <span>Your template</span>
                <textarea id="template-more" rows={4} value={own} maxLength={1500} disabled={busy} onChange={(e) => setOwn(e.target.value)} aria-describedby="own-help" />
                <span id="own-help" className="aside">Name the part, say what happens, and add its length. Up to 7 parts and 45 seconds.</span>
              </label>
            )}
            {says("template")}
          </section>

          <section aria-labelledby="idea-title" className="step">
            <h2 id="idea-title"><label htmlFor="idea">What&rsquo;s it about?</label></h2>
            <textarea id="idea" ref={area} value={idea} maxLength={1500} disabled={busy} aria-invalid={problem?.at === "idea" || undefined} aria-describedby="idea-help"
              placeholder="Write a sentence or two" onChange={(e) => tapIdea(e.target.value)} />
            {says("idea")}
            {(!enough(idea) || ready) && (
              <div className="ideas" role="group" aria-label="Ready ideas" data-ask={problem?.at === "idea" || undefined}>
                {problem?.at !== "idea" && <p>{ready ? "Ready to go. Add names or details if you like." : "Not sure what to write? Tap one."}</p>}
                {ideas.map((text) => <button type="button" key={text} className="tool" aria-pressed={idea === text} disabled={busy} onClick={() => tapIdea(text)}>{text}</button>)}
              </div>
            )}
            <p id="idea-help" className="aside">Any language works. Add names and prices if you want them said.</p>
            <div className="setup">
              <Pick label="Language" wide value={language} options={tongues} disabled={busy} onChange={(code) => { setLanguage(code); setPlace("everyday"); }} />
              <Pick label="Voice" value={speaker} disabled={busy} onChange={setSpeaker} options={[{ value: "man", name: "Man" }, { value: "woman", name: "Woman" }]} />
              <Extras says="Way of speaking, and your own voice"><div className="setup">
              {placesIn[language].length > 0 && (
                <Pick<PlaceId> label="Speech" wide value={place} disabled={busy} onChange={setPlace} options={[{ value: "everyday", name: `Everyday ${languages[language].name}` }, ...placesIn[language].map((value) => ({ value, name: places[value].name }))]} />
              )}
              <div className="lend">
                {mine
                  ? <>
                      <label className="tick"><input type="checkbox" checked={self} disabled={busy} onChange={(e) => castVoice(e.target.checked ? mine.key : undefined)} /><span>Your own voice in every shot</span></label>
                      <button type="button" className="tool" disabled={busy} onClick={() => { castVoice(undefined); setMine(null); setSelf(true); requestAnimationFrame(() => lend.current?.focus()); }}>Remove voice</button>
                    </>
                  : !lending && <button type="button" ref={lend} className="button light" disabled={busy} onClick={() => { quiet(); setLending(true); }}><Icon name="mic" />Use your own voice</button>}
              </div>
              </div></Extras>
              <button type="button" className="button go" aria-disabled={busy || reading > 0} aria-busy={reading > 0} onClick={() => write()}>{busy ? "Working…" : work ? "Make a new one" : "Make my Short"}</button>
            </div>
            {lending && <ActorVoice start={language}
              onClose={() => { setLending(false); requestAnimationFrame(() => lend.current?.focus()); }}
              onReady={(ready) => { castVoice(setMine(ready)!.key); setLending(false); }} />}
            <p className="message" role="status">{mine && self ? `Your voice will perform every shot, in any of the ${languageCodes.length} languages.` : ""}</p>
          </section>
        </div>
      </div>

      <section className="finished" aria-labelledby="finished-title" hidden={!busy && !work && problem?.at !== "make"}>
        <h2 id="finished-title" ref={heading} tabIndex={-1}>{busy ? stages[stage] : limited ? "Rate limit hit" : video && !changed ? "Your Short is ready" : work ? "Your Short" : "We couldn’t finish your Short"}</h2>
        <p className="message" role="status">
          {busy ? stage === "cutting" ? "This happens on your device. Keep this page open." : stage === "voicing" ? "One performance for the whole Short, so it sounds like one person telling it." : "This takes a few seconds." : video ? `${Math.round(video.seconds)} seconds, 1080 by 1920.${work && lengthOf(work.slots) - video.seconds > 2 ? ` The template is about ${lengthOf(work.slots)}, but the voice said it sooner, so there’s no silence at the end.` : ""}${changed ? " Your changes aren’t in it yet." : ""}` : ""}
        </p>
        {says("make")}
        <div className="result" hidden={!busy && !work && !video} data-empty={!work || undefined}>
          <div className="phone">
            <canvas ref={canvas} hidden={stage !== "cutting"} role="img" aria-label="Your Short, being cut" />
            {stage !== "cutting" && video && <video key={video.url} src={video.url} controls playsInline aria-label="Your finished Short" />}
            {stage !== "cutting" && !video && <div className="phone-wait">{stage && <Making now={stages[stage]} next={Object.values(stages).slice(Object.keys(stages).indexOf(stage) + 1)} />}</div>}
            {stage === "cutting" && <progress value={part} max={1} aria-label="Cutting your Short" />}
            <div className="controls">
              {busy ? <button type="button" className="tool" onClick={() => { control.current?.abort(); control.current = null; setStage(""); }}><Icon name="stop" solid />Stop</button> : (
                <>
                  {work && (changed || !video) && <button type="button" className="button" onClick={update}>{video ? "Update the Short" : "Finish the Short"}</button>}
                  {video && <a className={changed ? "button light" : "button"} href={video.url} download={video.file.name}>Download</a>}
                  {canShare && <button type="button" className="button light" onClick={send}>Share</button>}
                  {video && !changed && <Captions cues={video.cues} video={video.file.name} />}
                </>
              )}
            </div>
            {video && !changed && !busy && <WhatNext file={video.file} here="shorts" />}
          </div>

          {work && (
            <div className="board">
              <p className="aside">What it saw: {work.script.seen}</p>
              <ol>
                {work.script.parts.map((p, i) => (
                  <li key={`${work.script.take.id}-${i}`}>
                    <div className="shots">
                      {work.picks[i].slice(0, work.slots[i].cuts.length).map((pick, n) => <img key={n} src={stillAt(pick)?.url} alt="" />)}
                    </div>
                    <div className="part">
                      <h3>{work.slots[i].role}</h3>
                      <p className="part-say" lang={languages[work.script.take.language].html}>{p.say}</p>
                      {work.script.take.language !== "en-IN" && <p className="meaning" lang="en">{p.meaning}</p>}
                      {work.slots[i].words && (
                        <label className="field"><span>Words on screen</span>
                          <input type="text" lang={languages[work.script.take.language].html} value={work.screens[i]} maxLength={60} disabled={busy}
                            onChange={(e) => change({ screens: work.screens.map((s, n) => n === i ? e.target.value : s) })} />
                        </label>
                      )}
                      <button type="button" className="tool" disabled={busy} aria-expanded={picking === i} aria-label={`${picking === i ? "Close the shots" : "Change the shot"} for ${work.slots[i].role}`} onClick={() => setPicking(picking === i ? null : i)}>{picking === i ? "Close the shots" : "Change the shot"}</button>
                    </div>
                    {picking === i && (
                      <ul className="stills" aria-label={`Moments you can use for ${work.slots[i].role}`}>
                        {clips.flatMap((clip, c) => clip.stills.map((s, n) => {
                          const on = work.picks[i].some((x) => x.clip === c && x.at === s.at);
                          return (
                            <li key={`${clip.id}-${n}`}>
                              <button type="button" aria-pressed={on} aria-label={clip.footage.still ? `Picture ${clip.name}` : `${clip.name}, at ${Math.round(s.at)} seconds`}
                                onClick={() => change({ picks: work.picks.map((all, m) => m === i ? [{ clip: c, at: s.at }] : all) })}><img src={s.url} alt="" /></button>
                            </li>
                          );
                        }))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
              <div className="finish">
                <div className="setup">
                  <VoicePick label="Performed by" language={work.script.take.language} speaker={work.script.take.speaker} value={work.voice} disabled={busy} onChange={pickVoice} extra={mine ? [{ value: mine.key, name: "Your voice, AI copy" }] : []} />
                  <label className="tick"><input type="checkbox" checked={captioned} disabled={busy} onChange={(e) => { setCaptioned(e.target.checked); setChanged(true); }} /><span>Captions</span></label>
                  <label className="tick"><input type="checkbox" checked={natural} disabled={busy} onChange={(e) => { setNatural(e.target.checked); setChanged(true); }} /><span>Clips&rsquo; own sound, low</span></label>
                </div>
                <form className="field" onSubmit={(e) => { e.preventDefault(); if (note.trim().length > 1) write(note.trim()); }}>
                  <label htmlFor="note">Want different words? Say what to change</label>
                  <div className="own">
                    <input id="note" type="text" value={note} maxLength={400} disabled={busy} placeholder="Make the opening funnier" onChange={(e) => setNote(e.target.value)} />
                    <button type="submit" className="button light" disabled={busy}>Write it again</button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
