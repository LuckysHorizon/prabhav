"use client";

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { feelingIds, feelingOf, feelings, guess, longest, type Feeling } from "../../lib/feelings.ts";
import { languages, type Language, type Take } from "../../lib/types.ts";
import prints from "../../lib/voice-prints.json";
import { mannerOf, voices, type Voice } from "../../lib/voices.ts";
import { usePreview } from "../cast.tsx";
import { SaveLink } from "../editor/tick.tsx";
import { useLeave } from "../finish.tsx";
import { Pick, tongues, type Choice } from "../pick.tsx";
import { ActorVoice, type Actor } from "../studio/actor.tsx";
import { Owners } from "../logos.tsx";
import { Extras, Ring } from "../studio/extras.tsx";
import { Icon } from "../studio/icons.tsx";
import { clock, quiet, takeOver } from "../studio/record.ts";
import { Speak } from "../studio/speak.tsx";
import { explain } from "../studio/stream.ts";
import { colourOf, Face } from "./faces.tsx";
import { pack, shapeOf } from "./file.ts";
import { VoiceShape } from "../show/show.tsx";
import { Making } from "../show/making.tsx";

const own = "mine";
type Speaker = "man" | "woman";
type Read = { take: Take; changed: boolean; /** What it was read from, so the same message is never read twice. */ text: string; to: Language | ""; speaker: Speaker };
type Spoken = { blob: Blob; times: number[]; sure: boolean };
type Made = Spoken & { shape: number[]; url: string; file: File; take: Take; voice: string };

const tries = [
  { name: "I reached home", lang: "te-Latn", text: "Amma, nenu safe ga cherukunna. Nuvvu tension padaku, sarena? Miss you ❤️" },
  { name: "Good news", lang: "hi", text: "भाई, तू पास हो गया! मैंने कहा था ना? आज शाम पार्टी पक्की!" },
  { name: "An apology", lang: "en", text: "I'm sorry I shouted yesterday. I was scared, not angry. Can we talk tonight?" },
];
/** What each feeling is good for. */
const sounds: Record<Feeling, string> = {
  calm: "Plain news, a reminder", warm: "Love, comfort, thanks", joyful: "Good news, a greeting", laugh: "Something funny", sad: "Missing someone, sorry", sigh: "Tired, or relieved", cry: "In tears",
  afraid: "Fear for someone", unsure: "Not certain yet", angry: "Upset, and it shows", cold: "Hurt, held back", whisper: "A secret, late at night", shout: "Calling out",
};
const paces: { value: Take["delivery"]; name: string }[] = [{ value: "held", name: "Slow" }, { value: "open", name: "Natural" }, { value: "rush", name: "Quick" }];
const moods: Choice<Feeling>[] = feelingIds.map((id) => ({ value: id, name: feelings[id].name, note: sounds[id], mark: <Face feeling={id} /> }));
const first = (word: string) => [...word][0];
const speaks: Choice<Language | "">[] = [
  { value: "", name: "The language I wrote", note: "We work it out", mark: <span className="vm-letter" aria-hidden="true"><Icon name="words" /></span> },
  ...tongues.map((t) => ({ ...t, note: t.note ?? "Indian English", mark: <span className="vm-letter" lang={t.lang} aria-hidden="true">{first(t.name)}</span> })),
];
/** Where it can go. Without a share sheet, the file is saved and the app opens, ready to attach it. */
const apps = [
  { name: "WhatsApp", logo: "/apps/whatsapp.svg", to: "https://web.whatsapp.com/" },
  { name: "Telegram", logo: "/apps/telegram.svg", to: "https://web.telegram.org/" },
  { name: "Gmail", logo: "/apps/gmail.svg", to: "https://mail.google.com/mail/?view=cm" },
];
const team = [
  { logo: "token-factory", by: "Sarvam Token Factory", what: "reads what you mean, sentence by sentence" },
  { logo: "voice", by: "Sarvam’s latest TTS model", what: "says it with that feeling" },
  { logo: "saaras", by: "Saaras", what: "listens back, so no word goes missing" },
];
const genderOf = (language: Language, id: string): Speaker => voices[language].man.some((v) => v.id === id) ? "man" : "woman";

async function post<T>(path: string, body: object): Promise<T> {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), reply = await response.json().catch(() => null);
  if (!response.ok || !reply) throw new Error(reply?.error ?? "That didn’t work. Your message is safe. Try again.");
  return reply;
}
/** Private words, so nothing is kept on the device: the recordings go when the page closes. */
async function say(take: Take, voice: string, mine: Actor | null): Promise<Spoken> {
  let response: Response;
  if (voice === own && mine) {
    const body = new FormData();
    body.set("take", JSON.stringify(take)); body.set("pass", mine.pass); body.set("clip", mine.clip, "voice.wav");
    response = await fetch("/api/voice/speak", { method: "POST", body });
  } else response = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ take, voice }) });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "The voice couldn’t be made. Try again.");
  return { blob: await response.blob(), times: (response.headers.get("X-Beat-Times") ?? "0").split(",").map(Number), sure: response.headers.get("X-Words") !== "check" };
}

const bars = 64;
/** Plays the message. Its waveform is the real one, coloured by the feeling of each sentence. `onPart` says which is being spoken. */
function Player({ made, name, onPart }: { made: Made; name: string; onPart: (part: number) => void }) {
  const sound = useRef<HTMLAudioElement>(null), [on, setOn] = useState(false), [at, setAt] = useState(0), [length, setLength] = useState(0);
  const stop = useRef(() => sound.current?.pause()).current;
  useEffect(() => () => onPart(-1), [made]); // eslint-disable-line react-hooks/exhaustive-deps
  // The browser reports the place a few times a second. Asking on every frame keeps the waveform smooth.
  useEffect(() => {
    if (!on) return;
    let id = 0;
    const tick = () => { if (sound.current) { setAt(sound.current.currentTime); onPart(part(sound.current.currentTime)); } id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  const part = (t: number) => Math.max(0, made.times.findLastIndex((from) => t >= from - 0.05));
  return (
    <div className="vm-player">
      <audio ref={sound} src={made.url} preload="auto" onLoadedMetadata={(e) => setLength(e.currentTarget.duration)}
        onPlay={() => { takeOver(stop); setOn(true); }} onPause={() => { setOn(false); onPart(-1); }} onEnded={() => { setAt(0); if (sound.current) sound.current.currentTime = 0; }} />
      <button type="button" className="vm-play" aria-label={on ? "Pause your message" : "Play your message"} onClick={() => { if (on) sound.current?.pause(); else sound.current?.play().catch(() => setOn(false)); }}><Icon name={on ? "pause" : "play"} solid={!on} /></button>
      <div>
        <p><strong>{name}</strong><span className="clock">{clock(Math.floor(at))} / {clock(Math.round(length))}</span></p>
        <div className="vm-wave">
          {made.shape.map((v, i) => { const t = (i / bars) * length; return <i key={i} data-done={t < at || undefined} style={{ height: `${10 + v * 90}%`, "--tone": colourOf(feelingOf(made.take.beats[made.voice === own ? 0 : part(t)] ?? made.take.beats[0])) } as CSSProperties} />; })}
          <input type="range" min={0} max={length || 1} step={0.1} value={at} aria-label="Place in the message" aria-valuetext={`${Math.round(at)} of ${Math.round(length)} seconds`} onChange={(e) => { const t = Number(e.target.value); setAt(t); if (sound.current) sound.current.currentTime = t; }} />
        </div>
      </div>
    </div>
  );
}
/** The shape of a voice's own free recording. It fills while that recording plays. */
function Print({ language, voice, on }: { language: Language; voice: Voice; on: boolean }) {
  const [shape, seconds] = (prints as unknown as Record<string, Record<string, [string, number]>>)[language][voice.id];
  const drawn = [...shape].map((v, i) => <rect key={i} x={i * 4} y={12 - Number(v) * 1.2 - 1} width="2.400" height={Number(v) * 2.4 + 2} rx="1.200" />);
  return <svg className="vm-print" viewBox="0 0 120 24" preserveAspectRatio="none" aria-hidden="true"><g>{drawn}</g>{on && <g className="vm-heard" style={{ animationDuration: `${seconds}s` }}>{drawn}</g>}</svg>;
}

export function Message() {
  const id = useId(), box = useRef<HTMLTextAreaElement>(null), result = useRef<HTMLElement>(null), { playing, problem: heard, hear } = usePreview();
  const [text, setText] = useState(""), [to, setTo] = useState<Language | "">(""), [voice, setVoice] = useState("simran_hi_latenight");
  const [mine, setMine] = useState<Actor | null>(null), [mySpeaker, setMySpeaker] = useState<Speaker>("woman"), [lending, setLending] = useState(false);
  const [read, setRead] = useState<Read | null>(null), [made, setMade] = useState<Made | null>(null), [busy, setBusy] = useState<"" | "reading" | "voicing">(""), [problem, setProblem] = useState("");
  const [draft, setDraft] = useState<{ moods: Feeling[]; pace: Take["delivery"] } | null>(null), [part, setPart] = useState(-1), [canShare, setCanShare] = useState(false), [note, setNote] = useState("");
  const kept = useRef(new Map<string, Spoken>()), turn = useRef(0);
  const saved = useLeave(made?.url ?? (text.trim() ? "words" : undefined));

  const fresh = read && read.text === text && read.to === to;
  const language = to || (fresh ? read.take.language : guess(text)?.language) || "te-IN";
  const all = [...voices[language].woman, ...voices[language].man];
  // A voice from another language stays only if it is at home here too.
  const chosen = voice === own || all.some((v) => v.id === voice) ? voice : voices[language][genderOf("hi-IN", voice)][0].id;
  // How far a free recording has played, for the ribbon.
  const began = useRef(0);
  useEffect(() => { began.current = performance.now(); }, [playing]);
  const heardAt = useCallback(() => { const long = playing && (prints as unknown as Record<string, Record<string, [string, number]>>)[language][playing]?.[1]; return long ? Math.min(1, (performance.now() - began.current) / 1000 / long) : -1; }, [playing, language]);
  const speaker: Speaker = chosen === own ? mySpeaker : genderOf(language, chosen);

  useEffect(() => { if (made) setCanShare(Boolean(navigator.canShare?.({ files: [made.file] }))); }, [made]);
  useEffect(() => () => { if (made) URL.revokeObjectURL(made.url); }, [made]);
  // The button that made it has done its work, so the next thing to press is Play.
  useEffect(() => { if (made) { result.current?.querySelector<HTMLElement>(".vm-play")?.focus({ preventScroll: true }); result.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } }, [made]);

  async function make(change?: { moods: Feeling[]; pace: Take["delivery"] }) {
    if (busy) return;
    if (!text.trim()) { setProblem("Write your message first."); box.current?.focus(); return; }
    const now = ++turn.current;
    quiet(); setProblem(""); setNote("");
    try {
      let next = read;
      if (change && read) {
        setBusy("voicing");
        next = { ...read, take: (await post<{ take: Take }>("/api/message", { take: read.take, feelings: change.moods, delivery: change.pace })).take };
      } else if (!fresh || (read.changed && read.speaker !== speaker)) {
        setBusy("reading");
        next = { ...await post<{ take: Take; changed: boolean }>("/api/message", { text, speaker, ...to ? { language: to } : {} }), text, to, speaker };
      }
      if (now !== turn.current || !next) return;
      setRead(next); setBusy("voicing");
      const { take } = next, spoken = take.language;
      const as = chosen === own ? own : [...voices[spoken].man, ...voices[spoken].woman].some((v) => v.id === chosen) ? chosen : voices[spoken][speaker][0].id;
      const key = `${take.id}|${as}`, sound = kept.current.get(key) ?? await say(take, as, mine);
      kept.current.set(key, sound);
      const file = await pack(sound.blob, "Voice message");
      if (now !== turn.current) return;
      setVoice(as); setDraft(null);
      setMade({ ...sound, shape: await shapeOf(sound.blob, bars), url: URL.createObjectURL(file), file, take, voice: as });
    } catch (error) { if (now === turn.current) setProblem(explain(error)); } finally { if (now === turn.current) setBusy(""); }
  }
  /** On a phone the share sheet hands the file straight over. On a computer the file is saved, and the app opens beside it. */
  function sendTo(app: (typeof apps)[number]) {
    if (!made) return;
    if (canShare && matchMedia("(pointer: coarse)").matches) { setNote(`Choose ${app.name} in the list.`); share(); return; }
    Object.assign(document.createElement("a"), { href: made.url, download: made.file.name }).click();
    saved();
    window.open(app.to, "_blank", "noopener");
    setNote(`Saved as ${made.file.name}. Attach it in ${app.name}, which is open in a new tab.`);
  }
  async function share() {
    if (!made) return;
    try { await navigator.share({ files: [made.file] }); saved(); setNote("Shared."); }
    catch (error) { if (!(error instanceof Error && error.name === "AbortError")) setNote("Sharing didn’t open. Download it, then attach it in your chat."); }
  }
  async function lent(actor: Actor) {
    setLending(false); setMine(actor); setVoice(own);
    // The copy is new, so what was said in the last one is no longer wanted.
    for (const key of kept.current.keys()) if (key.endsWith(`|${own}`)) kept.current.delete(key);
    try { setMySpeaker(await (await import("../editor/jobs.ts")).speakerIn(actor.clip)); } catch (error) { console.warn(error); }
  }

  const nameOf = (v: string) => v === own ? "Your own voice" : all.find((x) => x.id === v)?.name ?? "";
  // Words, voice or language that no longer match what can be heard.
  const old = made && (made.voice !== chosen || !fresh), shown = made?.take;
  const now = draft ?? (shown ? { moods: shown.beats.map(feelingOf), pace: shown.delivery } : null);
  // On a phone the button is at the bottom, so what it started comes into view.
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => { if (busy && !made && matchMedia("(max-width: 40rem)").matches) { box.current?.blur(); stage.current?.scrollIntoView({ block: "center" }); } }, [busy, made]);
  const label = busy === "reading" ? "Reading the feeling…" : busy ? "Making the voice…" : made && !old ? "Make another take" : "Make my voice message";
  const row = (v: Voice) => (
    <li key={v.id} data-on={chosen === v.id || undefined}>
      <button type="button" className="vm-hear" data-live={playing === v.id || undefined} aria-label={`${playing === v.id ? "Stop" : "Hear"} ${v.name}`} onClick={() => hear(language, v.id)}><Icon name={playing === v.id ? "stop" : "play"} solid /></button>
      <label><input type="radio" name={id} checked={chosen === v.id} onChange={() => setVoice(v.id)} /><span><strong>{v.name}</strong><small>{mannerOf(v)}</small></span><Print language={language} voice={v} on={playing === v.id} /><i aria-hidden="true"><Icon name="done" /></i></label>
    </li>
  );
  return (
    <div className="vm">
      <header className="vm-head">
        <h1>Say it with feeling</h1>
        <p id="hint">Write a message. A voice says it the way you mean it, and you send it like any voice message.</p>
      </header>
      <form onSubmit={(e) => { e.preventDefault(); if (made && !old) kept.current.delete(`${made.take.id}|${made.voice}`); make(); }}>
        <div className="vm-write">
          <div className="frame">
            <Ring />
            <div className="composer">
              <textarea ref={box} id="message" aria-label="Your message" aria-describedby="hint" maxLength={longest} value={text} placeholder="Type it the way you’d text it. Any language, English letters and emoji are fine." onChange={(e) => { setText(e.target.value); setProblem(""); }} />
              <div className="tools">
                <Speak label="Speak it" limit={60} onText={(said) => { setText((was) => `${was.trim()} ${said}`.trim().slice(0, longest)); setProblem(""); }} />
                <Pick label="Say it in" value={to} options={speaks} onChange={setTo} />
                {text.length > longest - 200 && <span className="clock vm-left">{longest - text.length} left<span className="hidden"> characters</span></span>}
              </div>
            </div>
          </div>
          {!text && <div className="vm-tries" role="group" aria-label="Try one of these">{tries.map((t) => <button key={t.name} type="button" onClick={() => { setText(t.text); box.current?.focus(); }}><strong>{t.name}</strong><span lang={t.lang}>{t.text}</span></button>)}</div>}
        </div>
        <fieldset className="vm-voices">
          <legend>Who says it?</legend>
          <p>Press play to hear a voice. It’s free.</p>
          <div className="vm-show" ref={stage}>{busy ? <Making now={busy === "reading" ? "Reading the feeling" : "Making the voice"} next={busy === "reading" ? ["Making the voice"] : []} word="Voicing" beside /> : <><VoiceShape language={language} voice={playing || chosen} heard={heardAt} /><p><strong>{chosen === own && !playing ? "Your own voice" : all.find((v) => v.id === (playing || chosen))?.name}</strong></p></>}</div>
          <div>
            <h2>Women</h2><ul>{voices[language].woman.slice(0, 2).map(row)}</ul>
            <h2>Men</h2><ul>{voices[language].man.slice(0, 2).map(row)}</ul>
          </div>
          {voices[language].woman.length + voices[language].man.length > 4 && <Extras name="More voices" says={[...voices[language].woman.slice(2), ...voices[language].man.slice(2)].some((v) => v.id === chosen) ? `${nameOf(chosen)} is chosen` : `${Math.max(0, voices[language].woman.length - 2) + Math.max(0, voices[language].man.length - 2)} more to hear`}>
            {voices[language].woman.length > 2 && <><h2>Women</h2><ul>{voices[language].woman.slice(2).map(row)}</ul></>}
            {voices[language].man.length > 2 && <><h2>Men</h2><ul>{voices[language].man.slice(2).map(row)}</ul></>}
          </Extras>}
          <div className="vm-own" data-on={chosen === own || undefined}>
            <span className="vm-hear" aria-hidden="true"><Icon name="mic" /></span>
            {mine ? <>
              <label><input type="radio" name={id} checked={chosen === own} onChange={() => setVoice(own)} /><span><strong>Your own voice</strong><small>Kept until you close this page</small></span><i aria-hidden="true"><Icon name="done" /></i></label>
              <button type="button" className="tool" onClick={() => setLending(true)}>Read again</button>
            </> : <button type="button" className="vm-lend" aria-expanded={lending} onClick={() => setLending(true)}><strong>Use your own voice</strong><small>Read a few lines aloud, and it speaks as you</small></button>}
          </div>
          {heard && <p className="problem" role="alert">{heard}</p>}
          {lending && <ActorVoice start={language} use="message" onReady={lent} onClose={() => setLending(false)} />}
        </fieldset>
        <div className="vm-go" data-near={!made || old || undefined}>
          <button className={made && !old ? "button light" : "button vm-big"} aria-disabled={Boolean(busy)}>{busy && <i className="vm-turn" aria-hidden="true" />}{label}</button>
          {old && !busy && <p>You changed something. Make it again to hear it.</p>}
          {problem && <p className="problem" role="alert">{problem}</p>}
          <span className="hidden" role="status">{busy ? label : made && !old ? "Your voice message is ready. Press Play to hear it." : ""}</span>
        </div>
      </form>

      {made && shown && now && (
        <section ref={result} className="vm-made" aria-label="Your voice message" data-old={old || undefined}>
          <Player key={made.url} made={made} name={`${nameOf(made.voice) || "AI voice"}, in ${languages[shown.language].name}`} onPart={setPart} />
          <div className="vm-send">
            {apps.map((a) => <button key={a.name} type="button" aria-label={`Send with ${a.name}`} onClick={() => sendTo(a)}><img src={a.logo} alt="" width={26} height={26} />{a.name}</button>)}
            {canShare && <button type="button" onClick={() => share()}><Icon name="agent" />More</button>}
            <SaveLink className="button" href={made.url} file={made.file.name}>Download</SaveLink>
          </div>
          <p className="vm-note" role="status">{note}</p>
          {!made.sure && <p className="vm-note">We couldn’t hear every word clearly when we checked. Listen once before you send it.</p>}
          <header><h2>How it’s said</h2>
            {made.voice !== own && <div className="vm-pace" role="radiogroup" aria-label="Pace">{paces.map((p) => <label key={p.value}><input type="radio" name={`${id}pace`} checked={now.pace === p.value} disabled={Boolean(busy)} onChange={() => setDraft({ ...now, pace: p.value })} /><span>{p.name}</span></label>)}</div>}
          </header>
          {shown.note && <p>{shown.note}</p>}
          <ol lang={languages[shown.language].html}>
            {shown.beats.map((b, i) => (
              <li key={i} data-now={part === i || undefined}>
                <p>{b.text}</p>
                {made.voice === own ? null : <div lang="en"><Pick label="Feeling" hint={`Feeling of sentence ${i + 1}`} value={now.moods[i]} options={moods} disabled={Boolean(busy)} onChange={(mood) => setDraft({ ...now, moods: now.moods.map((m, n) => n === i ? mood : m) })} /></div>}
              </li>
            ))}
          </ol>
          {made.voice === own && <p>Your copied voice keeps the mood you read in. To change it, press Read again and read in another mood.</p>}
          {draft && <button type="button" className="button vm-again" aria-disabled={Boolean(busy)} onClick={() => make(draft)}>{busy && <i className="vm-turn" aria-hidden="true" />}{busy ? "Making the voice…" : "Say it this way"}</button>}
          <p className="vm-ai">This is an AI voice. If someone could mistake it for a real person, tell them.</p>
        </section>
      )}
      <Extras name="How it works" says="The Sarvam models behind it"><ul className="vm-team" aria-label="What does the work">
        {team.map((t) => <li key={t.by}><span><img src={`/tools/${t.logo}.svg`} alt="" width={30} height={30} /></span><p><strong>{t.by}</strong> {t.what}</p></li>)}
        <li><Owners /></li>
      </ul></Extras>
    </div>
  );
}
