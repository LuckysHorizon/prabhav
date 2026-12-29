"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as e from "../../lib/editor.ts";
import { putBack, setHook, spell, tidyUp, wordsOf } from "../../lib/first.ts";
import { heardIn, type Heard } from "../../lib/revoice.ts";
import { languageCodes, languages, type Language } from "../../lib/types.ts";
import type { Library } from "../editor/engine.ts";
import { caption, heardOf, speakerOf, type Ears } from "../editor/jobs.ts";
import { openMedia, type Media } from "../editor/media.ts";
import { readWork, saveFile, saveWork } from "../editor/store.ts";
import { carryLong, leave, useCarried, useLeave } from "../finish.tsx";
import { Pick, tongues } from "../pick.tsx";
import { Ring } from "../studio/extras.tsx";
import { Icon, type IconName } from "../studio/icons.tsx";
import { quiet } from "../studio/record.ts";
import { Speak } from "../studio/speak.tsx";
import { explain } from "../studio/stream.ts";
import { askPost, carryOut, drawn, firstTalking, firstWritten, listen, newVoice, openAll, projectOf, spokenNow, stamp, withHook, type Work } from "./jobs.ts";
import { AskFor, LookChoice, MusicChoice, VoiceChoice, Words } from "./panels.tsx";
import { Player, type PlayerHandle } from "./player.tsx";
import { Ready } from "./ready.tsx";
import { MakeShow } from "../show/show.tsx";
import { Making } from "../show/making.tsx";

type Phase = "start" | "working" | "long" | "ask" | "view" | "ready";
type Tool = "words" | "voice" | "look" | "music" | "ask";
const tools: [Tool, string, IconName][] = [["words", "Words", "words"], ["voice", "Voice", "sound"], ["look", "Look", "look"], ["music", "Music", "music"], ["ask", "Ask", "agent"]];
/** What comes back, each with the Sarvam product that does it and its own logo. */
const gets = [
  { icon: "saaras", by: "Saaras", name: "The quiet is cut and captions are on", what: "Long pauses go, your words stay, and they show in the language you speak." },
  { icon: "voice", by: "Sarvam’s latest TTS model", name: "A voice, if nobody talks", what: "Say what your clips are about, and an AI voice tells the story in 11 languages." },
  { icon: "token-factory", by: "Sarvam Token Factory", name: "It’s ready to post", what: "With a cover, titles and hashtags, written from what you said." },
];
/** Longer than this and most of it won't be watched, so finding its best parts is offered first. */
const longest = 90, most = 12;

const firstLanguage = (): Language => {
  try { const kept = localStorage.getItem("prabhav-make-language"); if (languageCodes.includes(kept as Language)) return kept as Language; } catch { /* Private windows may refuse. */ }
  for (const own of navigator.languages ?? []) { const found = languageCodes.find((c) => c !== "en-IN" && c.split("-")[0] === own.split("-")[0].replace("or", "od")); if (found) return found; }
  return "hi-IN";
};

/** From clips to a video that can be posted, for someone who has never edited one. */
export function Make() {
  const [phase, setPhase] = useState<Phase>("start"), [steps, setSteps] = useState<string[]>([]), [problem, setProblem] = useState(""), [note, setNote] = useState(""), [over, setOver] = useState(false);
  const [clips, setClips] = useState<Media[]>([]), [work, setWork] = useState<Work | null>(null), [tool, setTool] = useState<Tool | "">(""), [busy, setBusy] = useState(""), [said, setSaid] = useState<{ ask: string; say: string; did: string[] }[]>([]);
  const [told, setTold] = useState(""), [telling, setTelling] = useState(false), [idea, setIdea] = useState(""), [language, setLanguage] = useState<Language>("hi-IN"), [speaker, setSpeaker] = useState<"man" | "woman">("woman");
  const [undos, setUndos] = useState(0), [asking, setAsking] = useState(false);
  const library = useRef<Library>(new Map()).current, control = useRef<AbortController | null>(null), picker = useRef<HTMLInputElement>(null), heading = useRef<HTMLHeadingElement>(null), panel = useRef<HTMLElement>(null), player = useRef<PlayerHandle>(null);
  const latest = useRef<Work | null>(null), past = useRef<Work[]>([]), mark = useRef({ key: "", at: 0 }), ears = useRef<Ears>({ parts: {}, spoken: {} });
  useEffect(() => { setLanguage(firstLanguage()); return () => { control.current?.abort(); for (const m of library.values()) m.close(); library.clear(); }; }, [library]);

  const version = useRef(0), kept = useLeave(work ? `made-${version.current}` : idea.trim() || told.trim() || clips.some((c) => !c.name.startsWith("Tea stall")) ? "begun" : undefined);
  const show = (next: Phase) => { setPhase(next); requestAnimationFrame(() => { window.scrollTo({ top: 0 }); heading.current?.focus({ preventScroll: true }); }); };
  const put = (next: Work) => { latest.current = next; version.current++; setWork(next); setUndos(past.current.length); };
  /** Every change goes through here, so every change can be undone. Typing in one box undoes together. */
  function commit(next: Work, key = "") {
    if (!latest.current || next === latest.current) return;
    const now = performance.now();
    if (!key || mark.current.key !== key || now - mark.current.at > 1200) { past.current.push(latest.current); if (past.current.length > 60) past.current.shift(); }
    mark.current = { key, at: now };
    put(next);
  }
  const change = (project: e.Project, key?: string) => { if (latest.current) commit({ ...latest.current, project }, key); };
  function undo() { const last = past.current.pop(); mark.current.key = ""; if (last) put(last); }

  /** Runs one slow job. A failure leaves the video as it was. */
  async function run(job: (signal: AbortSignal) => Promise<void>, failed?: Phase) {
    if (control.current) return;
    quiet();
    setProblem("");
    const mine = new AbortController();
    control.current = mine;
    try { await job(mine.signal); }
    catch (error) {
      if (!mine.signal.aborted) { console.error(error); setProblem(explain(error).replace(/^Rate limit hit\. /, "")); }
      if (failed) show(failed);
    } finally { if (control.current === mine) control.current = null; setBusy(""); }
  }
  const step = (label: string) => setSteps((all) => all.at(-1) === label ? all : [...all, label]);

  function fresh() {
    for (const m of library.values()) m.close();
    library.clear();
    ears.current = { parts: {}, spoken: {} };
    past.current = []; latest.current = null;
    setWork(null); setClips([]); setTool(""); setSaid([]); setNote(""); setTold(""); setTelling(false); setIdea(""); setUndos(0); setProblem("");
  }
  const again = () => { if (!latest.current || confirm("Start again with other clips? This video will be gone unless you saved it.")) { fresh(); show("start"); } };

  async function add(files: File[]) {
    const wanted = files.filter((f) => /^(video|image)\//.test(f.type) || /\.(mp4|mov|webm|mkv|m4v|jpe?g|png|heic)$/i.test(f.name)).slice(0, most);
    if (!wanted.length) { if (files.length) setProblem("Choose a video or a photo."); return; }
    fresh();
    setSteps([]);
    show("working");
    await run(async (signal) => {
      const { list, wrong } = await openAll(wanted, library, (n) => step(wanted.length > 1 ? `Opening clip ${n + 1} of ${wanted.length}` : "Opening your video"), signal);
      if (!list.length) throw new Error(wrong.join(" ") || "That couldn't be opened.");
      setClips(list);
      setNote([...wrong, files.length > most ? `We used the first ${most} clips.` : ""].filter(Boolean).join(" "));
      if (list.length === 1 && list[0].kind === "video" && list[0].seconds > longest) { show("long"); return; }
      await begin(list, signal);
    }, "start");
  }

  /** Listens, then makes the first version, or asks what it's about when nobody says so. */
  async function begin(list: Media[], signal: AbortSignal) {
    const project = projectOf(list);
    step("Listening to what you say");
    const heard = await listen(project, library, ears.current, signal);
    ears.current = heard.ears;
    if (!heard.talking) { show("ask"); return; }
    const made = await firstTalking(project, library, heard.ears, step, signal);
    signal.throwIfAborted();
    put(made);
    show("view");
  }
  const whole = () => { setSteps([]); show("working"); run((signal) => begin(clips, signal), "long"); };
  const written = (text: string) => {
    try { localStorage.setItem("prabhav-make-language", language); } catch { /* It's asked again next time. */ }
    setSteps([]);
    show("working");
    run(async (signal) => { const made = await firstWritten(clips, library, { idea: text, language, speaker }, step, signal); signal.throwIfAborted(); if (latest.current) commit(made); else put(made); setTelling(false); show("view"); }, latest.current ? "view" : "ask");
  };
  const sample = () => run(async (signal) => {
    setBusy("Opening the sample");
    const response = await fetch("/samples/talk.mp4", { signal });
    if (!response.ok) throw new Error("The sample didn't load. Check your connection and try again.");
    const file = new File([await response.blob()], "Tea stall, AI voice.mp4", { type: "video/mp4" });
    queueMicrotask(() => { control.current = null; add([file]); });
  });
  useCarried((file) => add([file]));
  const trial = useRef(sample);
  trial.current = sample;
  useEffect(() => {
    const read = () => { if (location.hash === "#sample" && !latest.current && !control.current) { history.replaceState(null, "", location.pathname); trial.current(); } };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  // Changes to the finished first version.
  const change_ = (label: string, job: (w: Work, signal: AbortSignal) => Promise<Work>) => run(async (signal) => { setBusy(label); const next = await job(latest.current!, signal); signal.throwIfAborted(); commit(next); });
  const tell = () => change_("Writing it again", async (w, signal) => {
    const now = spokenNow(w), post = await askPost(wordsOf(w.project, heardOf(w.ears)), told.trim(), now, signal), old = w.project.texts.find((t) => t.id === w.hook);
    const ours = !old || Object.values(w.posts).some((p) => p?.hook === old.text), hooked = ours && post.hook && w.way === "talking" ? setHook(w.project, post.hook, drawn(now), w.hook) : { project: w.project, id: w.hook };
    setTelling(false);
    return { ...w, told: told.trim(), posts: { [now]: post }, project: hooked.project, hook: hooked.id };
  });
  const speak = (to: Language, who: "man" | "woman") => {
    if (latest.current?.way === "written") { setLanguage(to); setSpeaker(who); if (confirm("The words will be written again to match, so changes you made will go. Carry on?")) rewrite(to, who); return; }
    change_("Working on the voice", (w, signal) => newVoice(w, library, { language: to, speaker: who }, setBusy, signal));
  };
  const rewrite = (to: Language, who: "man" | "woman") => { const text = latest.current?.told ?? ""; setSteps([]); show("working"); run(async (signal) => { const made = await firstWritten(clips, library, { idea: text, language: to, speaker: who }, step, signal); signal.throwIfAborted(); commit(made); show("view"); }, "view"); };
  const ownVoice = () => { const w = latest.current!; commit(withHook({ ...w, project: e.showVersion(w.project, "own") })); };
  const ask = (wish: string) => run(async (signal) => {
    const { work: next, say, did } = await carryOut(wish, said.slice(-3).map(({ ask, say }) => ({ ask, say: say.slice(0, 600) })), latest.current!, library, setBusy, signal);
    signal.throwIfAborted();
    setSaid((all) => [...all, { ask: wish, say, did }]);
    commit(next);
  });
  const music = (file: File) => change_("Opening the music", async (w) => {
    const m = await openMedia(file, file.name);
    if (m.kind !== "sound") { m.close(); throw new Error("That isn't a sound. Choose an MP3, M4A or WAV file."); }
    library.set(m.id, m);
    // Under someone's own voice it has to stay lower, because only an AI voice makes it dip.
    const sound: e.Sound = { id: e.newId("s"), media: m.id, role: "music", start: 0, from: 0, to: e.round(Math.min(m.seconds, e.mainLength(w.project))), volume: w.way === "talking" ? 0.16 : 0.4, speed: 1, ai: false, before: 0, after: 0 };
    return { ...w, project: { ...w.project, off: { ...w.project.off, music: undefined }, sounds: [...w.project.sounds.filter((s) => s.role !== "music"), sound] } };
  });
  const latin = (on: boolean) => change_("Writing the captions again", async (w, signal) => ({ ...w, project: await caption({ ...w.project, latin: on || undefined }, w.ears, undefined, signal) }));

  async function toEditor(sure: boolean) {
    const w = latest.current!;
    try {
      if (!sure && (await readWork().catch(() => undefined))?.project.clips.length) { setAsking(true); return; }
      setBusy("Opening the editor");
      const used = new Set([...w.project.clips, ...w.project.layers, ...w.project.sounds, ...Object.values(w.project.versions ?? {}).flatMap((v) => v?.sounds ?? [])].map((x) => x.media)), media = [...library.values()].filter((m) => used.has(m.id));
      for (const m of media) await saveFile(m);
      await saveWork({ project: w.project, heard: w.ears.parts, spoken: w.ears.spoken, names: w.ears.names, media: media.map(({ id, name }) => ({ id, name })) });
      kept();
      leave("/editor");
    } catch (error) { console.error(error); setBusy(""); setProblem("This browser couldn't keep the project. Save the video here instead."); }
  }

  const title = (text: ReactNode) => <h1 ref={heading} tabIndex={-1}>{text}</h1>;
  const trouble = problem && <p className="problem" role="alert">{problem}</p>;
  const thumb = clips[0]?.still ?? "", files = <input ref={picker} type="file" accept="video/*,image/*,.mkv" multiple hidden onChange={(event) => { add([...event.target.files ?? []]); event.target.value = ""; }} />;

  if (phase === "start") return (
    <div className="mk-start" data-over={over || undefined} onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(event) => { event.preventDefault(); setOver(false); add([...event.dataTransfer.files]); }}>
      {title("Add what you filmed. We’ll make the video.")}
      <p id="hint">One clip of you talking, or a few clips of anything.</p>
      <button type="button" id="add-video" className="button mk-big" disabled={Boolean(busy)} onClick={() => picker.current?.click()}><Icon name="add" />Choose clips</button>
      <p className="mk-or">Nothing filmed yet? <button type="button" data-sample disabled={Boolean(busy)} onClick={sample}>{busy || "Try it with our sample"}</button></p>
      {trouble}
      <MakeShow />
      <ul className="mk-gets">
        {gets.map((g) => <li key={g.name}><span className="mk-tile"><img src={`/tools/${g.icon}.svg`} alt="" width={34} height={34} /></span><h2>{g.name}</h2><p>{g.what}</p><small>With {g.by}</small></li>)}
      </ul>
      <p className="aside">Your clips stay on this device. The sound goes to Sarvam to be understood, and small stills too if nobody talks.</p>
      {files}
    </div>
  );

  if (phase === "working") return (
    <div className="mk-wait">
      {title("Making your video")}
      <Making now={steps.at(-1) ?? "Getting ready"} live />
      <button type="button" className="tool" onClick={() => control.current?.abort()}>Stop</button>
    </div>
  );

  if (phase === "long") return (
    <div className="mk-ask">
      {title(`This video is ${spell(clips[0]?.seconds ?? 0).replaceAll(" ", "\u00a0")} long`)}
      <p id="hint">Most people watch a minute or less. We can find the parts worth posting, or use all of it.</p>
      <div className="controls">
        <button type="button" className="button" onClick={() => { const f = clips[0].file; carryLong(f instanceof File ? f : new File([f], clips[0].name, { type: f.type })).catch(() => setProblem("This browser couldn’t pass the video on. Open Shorts and choose One long video.")); }}>Find the best parts</button>
        <button type="button" className="button light" onClick={whole}>Use the whole video</button>
      </div>
      {trouble}
      <button type="button" className="tool" onClick={again}>Choose other clips</button>
    </div>
  );

  if (phase === "ask") return (
    <div className="mk-ask">
      {title("What’s it about?")}
      <p id="hint">Nobody talks in {clips.length > 1 ? "these clips" : "this clip"}, so an AI voice will tell the story. Say it in your own words.</p>
      <div className="mk-strip" aria-hidden="true">{clips.slice(0, 6).map((m) => <img key={m.id} src={m.still} alt="" />)}</div>
      <form onSubmit={(event) => { event.preventDefault(); written(idea); }}>
        <label className="field"><span className="hidden">What your video is about</span><span className="ring-box"><Ring /><textarea rows={3} maxLength={600} dir="auto" value={idea} placeholder="My mother’s pickle shop in Guntur. Open on Sundays." onChange={(event) => setIdea(event.target.value)} /></span></label>
        <Speak label="Say it" limit={60} onText={(heard) => setIdea((now) => (now ? `${now} ${heard}` : heard).slice(0, 600))} />
        <div className="mk-pair">
          <Pick label="Language" value={language} options={tongues} onChange={setLanguage} />
          <Pick label="Voice" value={speaker} options={[{ value: "woman", name: "Woman" }, { value: "man", name: "Man" }]} onChange={setSpeaker} />
        </div>
        <div className="controls">
          <button type="submit" className="button" disabled={!idea.trim()}>Make my video</button>
          <button type="button" className="button light" onClick={() => written("")}>Go by what my clips show</button>
        </div>
      </form>
      {trouble}
      <button type="button" className="tool" onClick={again}>Choose other clips</button>
    </div>
  );

  const w = work!;
  if (phase === "ready") return <Ready work={w} library={library} heading={heading} onBack={() => show("view")} onSaved={kept} onEdit={() => toEditor(false)} onPost={(posts) => { latest.current = { ...latest.current!, posts }; setWork(latest.current); }} />;

  const now = spokenNow(w), post = w.posts[now], p = w.project;
  return (
    <div className="mk-view">
      <header>
        {title("Here’s your video")}
        <p className="mk-about">
          {w.way === "talking" ? <>You&rsquo;re talking in {heardIn[w.spoken]}{post?.about ? ` about ${post.about}` : ""}.</> : <>We wrote it in {heardIn[now]}{post?.about ? `, about ${post.about}` : ""}.</>}{" "}
          {!telling && <button type="button" onClick={() => { setTold(w.told); setTelling(true); }}>Change</button>}
        </p>
        {telling && (
          <form className="mk-tell" onSubmit={(event) => { event.preventDefault(); if (told.trim()) { if (w.way === "written") written(told); else tell(); } }}>
            <label className="field"><span>What&rsquo;s it really about?</span><textarea rows={2} maxLength={600} dir="auto" value={told} autoFocus onChange={(event) => setTold(event.target.value)} /></label>
            <div className="mk-send"><Speak label="Say it" limit={60} onText={(heard) => setTold((t) => (t ? `${t} ${heard}` : heard).slice(0, 600))} /><button type="button" className="tool" onClick={() => setTelling(false)}>Cancel</button><button type="submit" className="button" disabled={!told.trim() || Boolean(busy)}>{w.way === "written" ? "Write it again" : "Use this"}</button></div>
          </form>
        )}
        {note && <p className="aside" role="status">{note}</p>}
      </header>

      <Player ref={player} project={p} library={library} busy={busy} />

      <div className="mk-side">
        <div className="mk-go">
          <button type="button" className="button mk-big" disabled={Boolean(busy)} onClick={() => { player.current?.pause(); show("ready"); }}>Get it ready to post</button>
          <button type="button" className="tool" disabled={!undos || Boolean(busy)} onClick={undo}><Icon name="undo" />Undo</button>
        </div>
        {trouble}
        <div className="mk-sheet">
        <nav className="mk-tools" aria-label="Change your video">
          {tools.map(([id, label, icon]) => <button key={id} type="button" aria-pressed={tool === id} aria-controls="mk-panel" onClick={() => { const next = tool === id ? "" : id; setTool(next); if (next && innerWidth < 900) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })); }}><Icon name={icon} /><span>{label}</span></button>)}
        </nav>
        <section id="mk-panel" ref={panel} className="mk-panel" inert={Boolean(busy)} aria-label={tool ? tools.find(([id]) => id === tool)![1] : "What we did"}>
          {tool === "words" && <Words project={p} onChange={change} onSeek={(at) => player.current?.seek(at)} onLatin={latin} />}
          {tool === "voice" && <VoiceChoice key={`${now}${w.way}`} now={now in languages ? now as Language : "hi-IN"} speaker={w.voice?.speaker ?? w.written?.speaker ?? speakerOf(p, library, w.ears)} own={w.way === "talking" && !p.sounds.some(e.stands)} busy={Boolean(busy)} onMake={speak} onOwn={w.way === "talking" && p.sounds.some(e.stands) ? ownVoice : undefined} />}
          {tool === "look" && <LookChoice project={p} thumb={thumb} spoken={drawn(now)} onChange={change} />}
          {tool === "music" && <MusicChoice project={p} library={library} busy={Boolean(busy)} onAdd={music} onChange={change} />}
          {tool === "ask" && <AskFor busy={Boolean(busy)} said={said} onAsk={ask} />}
          {!tool && <Did work={w} library={library} shots={w.way === "written" ? p.clips.length : 0} from={clips.length} onChange={commit} />}
        </section>
        </div>
        <div className="mk-more">
          {asking ? <><p className="aside" role="status">The full editor already has a project. This one would replace it.</p><button type="button" className="tool" onClick={() => { setAsking(false); toEditor(true); }}>Replace it</button><button type="button" className="tool" onClick={() => setAsking(false)}>Keep it</button></>
            : <><button type="button" className="tool" disabled={Boolean(busy)} onClick={() => toEditor(false)}>Open in the full editor</button><button type="button" className="tool" disabled={Boolean(busy)} onClick={again}>Choose other clips</button></>}
        </div>
      </div>
      {files}
    </div>
  );
}

/** What was done, in plain words. Each one can be switched off, and on again. */
function Did({ work: w, library, shots, from, onChange }: { work: Work; library: Library; shots: number; from: number; onChange: (next: Work) => void }) {
  const p = w.project, now = spokenNow(w), voiced = p.sounds.some(e.stands), track = (t: e.Track) => onChange({ ...w, project: e.switchTrack(p, t) });
  const stills = useMemo(() => new Set([...library.values()].filter((m) => m.kind === "image").map((m) => m.id)), [library, w.ears]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows: { icon: IconName; name: string; more?: string; on: boolean; off?: string; flip?: () => void }[] = [];
  const at = stamp(p.clips), taken = w.full ? w.full.reduce((sum, c) => sum + e.lengthOf(c), 0) : 0, tight = at === w.cut;
  if (shots) rows.push({ icon: "film", name: `Chose ${shots} moments`, more: from > 1 ? `From your ${from} clips` : "From your clip", on: true });
  if (w.full && (tight || at === stamp(w.full))) rows.push({ icon: "split", name: "Cut the quiet parts", more: tight ? `${spell(taken - e.mainLength(p))} taken out` : "All of it is back in", on: tight, off: voiced ? "Go back to your own voice to change this" : undefined, flip: () => onChange({ ...w, project: tight ? putBack(p, w.full!) : tidyUp(p, heardOf(w.ears), stills) }) });
  if (w.framed.length) { const on = p.clips.some((c) => w.framed.includes(c.media) && !c.whole); rows.push({ icon: "fit", name: "Filled the phone screen", more: on ? "You stay in the middle" : "The whole picture shows", on, flip: () => onChange({ ...w, project: { ...p, clips: p.clips.map((c) => w.framed.includes(c.media) ? { ...c, whole: on } : c) } }) }); }
  const captions = p.texts.filter((t) => t.role === "caption"), titles = p.texts.filter((t) => t.role === "title");
  if (captions.length) rows.push({ icon: "caption", name: "Added captions", more: p.latin ? `${heardIn[now]}, in English letters` : `In ${heardIn[now]}`, on: !p.off?.caption, flip: () => track("caption") });
  if (titles.length) rows.push({ icon: "title", name: titles.length > 1 ? `Added ${titles.length} titles` : "Added a title", more: titles[0].text, on: !p.off?.title, flip: () => track("title") });
  if (w.way === "written") rows.push({ icon: "mic", name: "Wrote and recorded a voice", more: `AI voice in ${heardIn[now]}`, on: !p.off?.voice, flip: () => track("voice") });
  else if (w.voice && e.versionFits(p, w.voice.language)) rows.push({ icon: "sound", name: `Changed the voice to ${heardIn[w.voice.language as Heard]}`, more: voiced ? "AI voice" : "Your own voice is back", on: voiced, flip: () => onChange(withHook({ ...w, project: e.showVersion(p, voiced ? "own" : w.voice!.language) })) });
  if (p.sounds.some((s) => s.role === "music")) rows.push({ icon: "music", name: "Added your music", on: !p.off?.music, flip: () => track("music") });
  return (
    <>
      <h2>What we did</h2>
      <ul className="mk-did">
        {rows.map((r) => <li key={r.name}>{r.flip ? <label><i aria-hidden="true"><Icon name={r.icon} /></i><span><strong>{r.name}</strong>{(r.off ?? r.more) && <small dir="auto">{r.off ?? r.more}</small>}</span><input type="checkbox" role="switch" checked={r.on} disabled={Boolean(r.off)} onChange={r.flip} /></label> : <div><i aria-hidden="true"><Icon name={r.icon} /></i><span><strong>{r.name}</strong>{r.more && <small>{r.more}</small>}</span></div>}</li>)}
      </ul>
    </>
  );
}
