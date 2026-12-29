"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { heroLines, type HeroDelivery, type HeroLanguage } from "../../lib/hero.ts";
import heroPrints from "../../lib/hero-prints.json";
import { languages } from "../../lib/types.ts";
import voicePrints from "../../lib/voice-prints.json";
import { Beam } from "./beam.tsx";
import { Icon } from "../studio/icons.tsx";
import { playFile, takeOver } from "../studio/record.ts";
import { shapeOf, SiriWave, Waveform } from "./waves.tsx";
import "./show.css";

gsap.registerPlugin(useGSAP);

const moves = "(prefers-reduced-motion: no-preference)";

/** The bright part of each tool's page: something the tool really made, to look at or play before you start. */
function Stand({ kind, label, children, enter }: { kind: string; label: string; children: ReactNode; enter?: (line: gsap.core.Timeline) => void }) {
  const box = useRef<HTMLElement>(null);
  // One entrance, once. Everything is already in its finished place without it, and goes back to it after.
  useGSAP((_, safe) => {
    const media = gsap.matchMedia(), el = box.current!;
    media.add(moves, () => { enter?.(gsap.timeline({ defaults: { ease: "expo.out", duration: 1.1, clearProps: "transform,translate,rotate,scale,opacity" } })); });
    // What stands on the stage leans towards a mouse, the near things more than the far ones.
    media.add(`${moves} and (hover: hover) and (pointer: fine)`, () => {
      const x = gsap.quickTo(el, "--lean-x", { duration: 0.6, ease: "power3" }), y = gsap.quickTo(el, "--lean-y", { duration: 0.6, ease: "power3" });
      const lean = safe!((e: PointerEvent) => { const b = el.getBoundingClientRect(); x((e.clientX - b.left) / b.width * 2 - 1); y((e.clientY - b.top) / b.height * 2 - 1); }) as (e: PointerEvent) => void, rest = safe!(() => { x(0); y(0); }) as () => void;
      el.addEventListener("pointermove", lean, { passive: true }); el.addEventListener("pointerleave", rest);
      return () => { el.removeEventListener("pointermove", lean); el.removeEventListener("pointerleave", rest); };
    });
  }, { scope: box });
  return <aside ref={box} className="show" data-kind={kind} aria-label={label}>{children}</aside>;
}

/** Goes through a few examples by itself, `rounds` times, until someone chooses one or stops looking. */
function useTurns(count: number, every: number, rounds: number, next: (step: number) => void) {
  const live = useRef(true), go = useRef(next);
  useEffect(() => { go.current = next; });
  useEffect(() => {
    if (!matchMedia(moves).matches) return;
    let step = 0;
    const timer = setInterval(() => { if (document.hidden) return; if (!live.current || step >= count * rounds) return clearInterval(timer); step++; go.current(step % count); }, every);
    return () => clearInterval(timer);
  }, [count, every, rounds]);
  return useCallback(() => { live.current = false; }, []);
}

/** A clip as it was filmed: silent, moving while you can see it, still after three times through. */
function Raw({ name }: { name: string }) {
  const clip = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = clip.current!, saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saving || !matchMedia(moves).matches) return;
    let times = 0;
    const again = () => { if (++times < 3) v.play().catch(() => {}); };
    const sight = new IntersectionObserver(([e]) => { if (e.isIntersecting && times < 3) v.play().catch(() => {}); else v.pause(); });
    v.addEventListener("ended", again); const wait = setTimeout(() => sight.observe(v), 900);
    return () => { clearTimeout(wait); sight.disconnect(); v.removeEventListener("ended", again); };
  }, []);
  return <video ref={clip} className="show-raw" src={`/samples/${name}.mp4`} poster={`/samples/frame-${name}.jpg`} muted playsInline preload="none" tabIndex={-1} aria-hidden="true" />;
}

/** A finished video that plays where it stands, and hands the sound over when something else plays. */
function Film({ src, poster, label, lang }: { src: string; poster: string; label: string; lang?: string }) {
  const video = useRef<HTMLVideoElement>(null), [playing, setPlaying] = useState(false), asked = useRef(false);
  const play = useCallback(() => { const v = video.current!; asked.current = true; takeOver(() => v.pause()); v.play().catch(() => {}); }, []);
  // Another language carries on from the same moment.
  const at = useRef(0);
  useEffect(() => { const v = video.current!; if (!asked.current) return; v.currentTime = at.current; play(); }, [src, play]);
  return (
    <div className="show-film">
      <video ref={video} src={src} poster={poster} preload="none" playsInline lang={lang} aria-label={label} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { at.current = 0; setPlaying(false); }} onTimeUpdate={(e) => { at.current = e.currentTarget.currentTime; }} />
      <button type="button" className="show-play" data-on={playing || undefined} aria-label={`${playing ? "Pause" : "Play"} ${label}`} onClick={() => playing ? video.current!.pause() : play()}><Icon name={playing ? "pause" : "play"} solid={!playing} /></button>
    </div>
  );
}

/** One choice out of a few, sitting on the stage. */
function Choose<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; name: string; lang?: string; en?: string }[]; onChange: (value: T) => void }) {
  const row = useRef<HTMLDivElement>(null), thumb = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = row.current!, t = thumb.current!, put = () => { const b = el.querySelector<HTMLElement>("[aria-pressed=true]"); if (b) Object.assign(t.style, { width: `${b.offsetWidth}px`, height: `${b.offsetHeight}px`, transform: `translate(${b.offsetLeft}px, ${b.offsetTop}px)` }); };
    put(); const ready = requestAnimationFrame(() => { el.dataset.moves = ""; }), sizes = new ResizeObserver(put); sizes.observe(el);
    return () => { cancelAnimationFrame(ready); sizes.disconnect(); };
  }, [value]);
  return <div ref={row} className="show-choose" role="group" aria-label={label}><i ref={thumb} aria-hidden="true" />{options.map((o) => <button key={o.value} type="button" lang={o.lang} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.name}{o.en && <small lang="en">{o.en}</small>}</button>)}</div>;
}

// The clips fan out from behind the finished film as it rises.
const fan = (line: gsap.core.Timeline) => line.from(".show-raw", { x: (i) => [230, 120, 240][i], y: (i) => [150, 60, -90][i], rotation: 0, scale: 0.82, opacity: 0, stagger: 0.07, duration: 1.2 }).from(".show-film", { y: 90, scale: 0.92, opacity: 0 }, 0).from(".show-tag", { opacity: 0, y: 14, duration: 0.45, stagger: 0.12 }, 0.95);

export function MakeShow() {
  return (
    <Stand kind="make" label="An example: clips of a tea stall, and the video made from them" enter={fan}>
      {["glasses", "street", "night"].map((name) => <Raw key={name} name={name} />)}
      <Film src="/samples/short.mp4" poster="/samples/short.jpg" label="the finished video, about a tea stall" />
      <span className="show-tag" data-at="before">What was filmed</span><span className="show-tag" data-at="after">What came back</span>
    </Stand>
  );
}

const looks = [{ value: "poster", name: "Poster" }, { value: "kolam", name: "Kolam" }, { value: "signal", name: "Signal" }] as const;
type Look = (typeof looks)[number]["value"];
export function ShortsShow() {
  const [on, setOn] = useState<Look>("poster"), first = looks.findIndex((l) => l.value === on), chosen = useTurns(3, 2600, 2, (i) => setOn(looks[i].value));
  const pick = (look: Look) => { chosen(); setOn(look); };
  return (
    <Stand kind="shorts" label="Examples: three looks a Short can have" enter={(line) => line.from(".show-looks", { opacity: 0, duration: 0.6 }).from(".show-look img", { y: 70, stagger: 0.08 }, 0).from(".show-choose", { y: 40, opacity: 0, duration: 0.5 }, 0.5)}>
      <div className="show-looks">{looks.map((l, i) => <button key={l.value} type="button" tabIndex={-1} aria-hidden="true" className="show-look" data-place={(i - first + 3) % 3} onClick={() => pick(l.value)}><img src={`/samples/look-${l.value}.jpg`} alt="" width={720} height={1280} /></button>)}</div>
      <Choose label="Look" value={on} options={[...looks]} onChange={pick} />
    </Stand>
  );
}

const tongues = [{ value: "talk", name: "हिन्दी", lang: "hi", en: "Hindi" }, { value: "talk-te", name: "తెలుగు", lang: "te", en: "Telugu" }, { value: "talk-bn", name: "বাংলা", lang: "bn", en: "Bengali" }, { value: "talk-ml", name: "മലയാളം", lang: "ml", en: "Malayalam" }];
export function RevoiceShow() {
  const [on, setOn] = useState("talk"), now = tongues.find((t) => t.value === on)!;
  return (
    <Stand kind="revoice" label="An example: one video in four languages, with AI voices" enter={(line) => line.from(".show-film", { y: 90, scale: 0.92, opacity: 0 }).from(".show-choose button", { opacity: 0, y: 10, stagger: 0.06, duration: 0.4 }, 0.4)}>
      <Film src={`/samples/${on}.mp4`} poster="/samples/talk.jpg" label={`the tea stall video in ${now.en}`} lang={now.lang} />
      <Choose label="Hear it in" value={on} options={tongues} onChange={setOn} />
    </Stand>
  );
}

const ways: { value: HeroDelivery; name: string }[] = [{ value: "whisper", name: "Whisper" }, { value: "cold", name: "Cold" }, { value: "shout", name: "Shout" }];
const spoken: { value: HeroLanguage; name: string; lang: string }[] = (["te-IN", "hi-IN", "ta-IN", "en-IN"] as const).map((l) => ({ value: l, name: languages[l].own, lang: languages[l].html }));
/** Real performances. The ribbon is the shape of the recording you hear. */
export function DialogueShow() {
  const [way, setWay] = useState<HeroDelivery>("cold"), [language, setLanguage] = useState<HeroLanguage>("te-IN"), [playing, setPlaying] = useState(false), [problem, setProblem] = useState("");
  const sound = useRef<HTMLAudioElement | null>(null), id = `${language.slice(0, 2)}-${way}` as keyof typeof heroPrints, line = heroLines[language][way];
  const shape = useMemo(() => { const [digits, loud] = heroPrints[id] as [string, number]; return shapeOf(digits, 0.35 + loud * 0.65); }, [id]);
  // As loud as the recording is at the moment you hear, and quiet between times.
  const loud = useCallback(() => { const s = sound.current; return s && !s.paused && s.duration ? 0.2 + 1.1 * shape[Math.min(shape.length - 1, Math.floor((s.currentTime / s.duration) * shape.length))] : 0.55; }, [shape]);
  useEffect(() => () => sound.current?.pause(), []);
  const stop = () => { sound.current?.pause(); setPlaying(false); };
  async function hear(file: string) {
    const s = sound.current ??= new Audio(); setProblem("");
    s.onended = () => setPlaying(false); s.onpause = () => setPlaying(false); s.src = `/hero/${file}.m4a`; takeOver(stop); setPlaying(true);
    try { await playFile(s, () => sound.current === s); setPlaying(true); } catch (error) { setPlaying(false); if ((error as Error).name !== "AbortError") setProblem((error as Error).message); }
  }
  return (
    <Stand kind="dialogue" label="An example: one line, performed three ways by an AI voice" enter={(l) => l.from(".show-choose", { y: 12, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.25)}>
      <Choose label="Language" value={language} options={spoken} onChange={(l) => { setLanguage(l); if (playing) hear(`${l.slice(0, 2)}-${way}`); }} />
      <div className="show-line"><p key={id} lang={languages[language].html} data-delivery={way}>{line.rows.map((r, n) => <span key={r}>{r.split(" ").map((w, i) => <b key={i} style={{ "--i": n * 3 + i } as CSSProperties}>{w} </b>)}</span>)}</p>{line.en && <p>{line.en}</p>}</div>
      <SiriWave sun level={loud} news={id} />
      <div className="show-bar">
        <button type="button" className="show-play" data-on={playing || undefined} aria-label={playing ? "Stop" : "Hear the line"} onClick={() => playing ? stop() : hear(id)}><Icon name={playing ? "stop" : "play"} solid /></button>
        <Choose label="How it’s said" value={way} options={ways} onChange={(w) => { setWay(w); hear(`${language.slice(0, 2)}-${w}`); }} />
      </div>
      {problem && <p className="show-tag" role="alert">{problem}</p>}
    </Stand>
  );
}

const prints = voicePrints as unknown as Record<string, Record<string, [string, number]>>;
/** The shape of one voice's own recording, for the voice being chosen. */
export function VoiceShape({ language, voice, heard }: { language: string; voice: string; heard?: () => number }) {
  const digits = prints[language]?.[voice]?.[0], shape = useMemo(() => shapeOf(digits ?? "123456787654345676543456787654", digits ? 0.9 : 0.5), [digits]);
  return <Waveform shape={shape} heard={heard} />;
}

/** Two voices answering each other: yours, then your partner's. */
export function RehearseShow() {
  const shape = useMemo(() => { const [a, b] = Object.values(prints["hi-IN"]).map((v) => v[0]); return [...shapeOf(a.slice(0, 15), 0.62).filter((_, i) => i % 2), ...shapeOf(b.slice(0, 15), 0.95).filter((_, i) => i % 2)]; }, []);
  const [turn, setTurn] = useState(0.25), at = useRef(0);
  useEffect(() => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const timer = setInterval(() => { if (!document.hidden) { at.current = performance.now(); setTurn((t) => t < 0.5 ? 0.75 : 0.25); } }, 3200); return () => clearInterval(timer); }, []);
  const loud = useCallback(() => { const t = Math.min(0.99, (performance.now() - at.current) / 2600); return at.current ? 0.35 + 0.75 * shape[Math.floor(((turn < 0.5 ? 0 : 0.5) + t * 0.5) * shape.length)] : 0.6; }, [turn, shape]);
  return (
    <Stand kind="rehearse" label="How it goes: you say your line, and your AI partner answers" enter={(l) => l.from(".show-turn", { y: 26, scale: 0.94, opacity: 0, stagger: 0.14, duration: 0.9 })}>
      <div className="show-turns"><p className="show-turn" data-on={turn < 0.5 || undefined}><Icon name="mic" /><strong>You</strong>say your line</p><p className="show-turn" data-on={turn > 0.5 || undefined}><Icon name="sound" /><strong>Your partner</strong>answers in character</p></div>
      <SiriWave sun level={loud} news={turn} />
    </Stand>
  );
}

export function DescribeShow() {
  return (
    <Stand kind="describe" label="An example of a spoken description" enter={(l) => l.from(".show-still", { scale: 1.25, duration: 1.4, ease: "power3.out" }).from(".show-says", { y: 50, scale: 0.96, opacity: 0, duration: 0.9 }, 0.25).from(".show-track i", { scaleY: 0, stagger: 0.07, duration: 0.5 }, 0.5)}>
      <img className="show-still" src="/samples/talk.jpg" alt="" width={720} height={1280} />
      <div className="show-says"><Icon name="sound" /><p>{"A steel kettle tilts. Tea pours into a row of small glasses.".split(" ").map((w, i) => <b key={i} style={{ "--i": i } as CSSProperties}>{w} </b>)}</p></div>
      <div className="show-track" aria-hidden="true"><i style={{ flex: 3 }} /><i data-voice style={{ flex: 2 }} /><i style={{ flex: 4 }} /><i data-voice style={{ flex: 1.6 }} /><i style={{ flex: 2 }} /><span className="show-head"><b /></span></div>
      <p className="show-key"><span><b />People speaking</span><span><b data-voice />Descriptions in the pauses</span></p>
    </Stand>
  );
}

const checks = [["caption", "Captions", "for people who can’t hear it"], ["sound", "Spoken descriptions", "for people who can’t see it"], ["eye", "A check for flashing", "for people it could harm"]] as const;
export function AccessShow() {
  return (
    <Stand kind="access" label="What the agent looks for" enter={(l) => l.from(".show-still", { scale: 1.25, duration: 1.4, ease: "power3.out" }).from(".show-checks", { y: 60, scale: 0.96, opacity: 0, duration: 1 }, 0.15)}>
      <img className="show-still" src="/samples/frame-street.jpg" alt="" width={540} height={960} />
      <ul className="show-checks">{checks.map(([icon, name, why], i) => <li key={name} style={{ "--i": i } as CSSProperties}><span><Icon name={icon} /></span><p><strong>{name}</strong>{why}</p><svg className="show-tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path pathLength="1" d="m7 12.4 3.4 3.4L17 9" /></svg></li>)}</ul>
    </Stand>
  );
}

export function AgentsShow() {
  return (
    <Stand kind="agents" label="Agents that can connect to Prabhav" enter={(l) => l.from(".beam-hub", { scale: 0.7, opacity: 0, duration: 0.9 }).from(".beam li", { scale: 0.7, opacity: 0, stagger: 0.07, duration: 0.8 }, 0.15).from(".beam > svg", { opacity: 0, duration: 0.6 }, 0.5)}>
      <Beam />
    </Stand>
  );
}
