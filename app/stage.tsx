"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { heroLanguages, heroLines, type HeroDelivery, type HeroLanguage } from "../lib/hero.ts";
import { languages } from "../lib/types.ts";
import { Icon } from "./studio/icons.tsx";
import { quiet, takeOver } from "./studio/record.ts";
import { tools } from "./tools.ts";

const deliveries: { id: HeroDelivery; label: string; note: string }[] = [
  { id: "whisper", label: "Whisper", note: "Close to the villain’s ear" },
  { id: "cold", label: "Cold", note: "Quiet, with no hurry at all" },
  { id: "shout", label: "Shout", note: "Across the whole street" },
];

type Shown = { language: HeroLanguage; delivery: HeroDelivery };
const same = (a: Shown, b: Shown) => a.language === b.language && a.delivery === b.delivery;
const file = ({ language, delivery }: Shown) => `/hero/${language.slice(0, 2)}-${delivery}.m4a`;
const reading = 4600; // How long each line stays, in milliseconds.

/** One line, set in the weight and width of its delivery. While it plays, each word lifts as it is said. */
function Line({ shown, state, saying = false }: { shown: Shown; state: "first" | "in" | "out"; saying?: boolean }) {
  const { rows, at } = heroLines[shown.language][shown.delivery];
  const [second, end] = at;
  let index = 0;
  return (
    <p className="spoken" lang={languages[shown.language].html} data-delivery={shown.delivery} data-state={state} data-saying={saying || undefined} aria-hidden={state === "out" || undefined}>
      {rows.map((row, r) => {
        const from = r ? second : 0, span = (r ? end : second) - from;
        let before = 0;
        return (
          <span className="row" key={row}>
            {row.split(" ").map((word, w) => {
              const said = from + (before / row.length) * span * 0.85;
              before += word.length + 1;
              return <span className="word" key={w} style={{ "--i": index++, "--said": `${said.toFixed(2)}s` } as React.CSSProperties}>{word}{" "}</span>;
            })}
          </span>
        );
      })}
    </p>
  );
}

export function Stage({ children }: { children: React.ReactNode }) {
  const [shown, setShown] = useState<Shown>({ language: "te-IN", delivery: "cold" });
  const [leaving, setLeaving] = useState<Shown | null>(null);
  const [playing, setPlaying] = useState(false);
  const [moving, setMoving] = useState(true);
  const [error, setError] = useState("");
  const now = useRef(shown);
  const player = useRef<HTMLAudioElement | null>(null);

  const show = useCallback((next: Shown) => {
    if (same(now.current, next)) return;
    setLeaving(now.current);
    now.current = next;
    setShown(next);
  }, []);

  // People who ask for less motion choose each line themselves.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setMoving(false);
    // The Hindi and Tamil letters are fetched early, so those lines don't change shape as they arrive.
    const style = getComputedStyle(document.documentElement);
    for (const [name, text] of [["--font-devanagari", "धीरे"], ["--font-tamil", "புயல்"]]) document.fonts?.load(`500 40px ${style.getPropertyValue(name)}`, text).catch(() => {});
    return () => player.current?.pause();
  }, []);

  useEffect(() => {
    if (!moving || playing) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      const { language, delivery } = now.current;
      show({ delivery, language: heroLanguages[(heroLanguages.indexOf(language as (typeof heroLanguages)[number]) + 1) % heroLanguages.length] });
    }, reading);
    return () => clearInterval(timer);
  }, [moving, playing, shown, show]);

  async function play(next: Shown) {
    const again = playing && same(now.current, next);
    quiet();
    if (again) return;
    show(next);
    setError("");
    const sound = new Audio(file(next));
    player.current = sound;
    const stop = () => { sound.pause(); if (player.current === sound) setPlaying(false); };
    sound.onended = stop;
    takeOver(stop);
    try {
      await sound.play();
      if (player.current === sound) setPlaying(!sound.paused);
    } catch (problem) {
      // Pressing another line stops this one before it starts, which is not a fault.
      if (player.current === sound && !(problem instanceof Error && problem.name === "AbortError")) setError("That recording didn’t load. Check your connection and press it again.");
    }
  }

  const { en } = heroLines[shown.language][shown.delivery];
  const key = `${shown.language}-${shown.delivery}`;

  return (
    <section className="stage" data-delivery={shown.delivery} data-still={!moving || undefined} aria-labelledby="title">
      <picture className="valley">
        <source media="(max-width: 40rem)" type="image/avif" srcSet="/hero/meadow.avif" />
        <source media="(max-width: 40rem)" srcSet="/hero/meadow.webp" />
        <source type="image/avif" srcSet="/hero/valley.avif" />
        <img src="/hero/valley.webp" alt="" width={1672} height={941} fetchPriority="high" />
      </picture>
      <svg className="orbits" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <ellipse cx="50" cy="50" rx="42" ry="44" /><ellipse cx="50" cy="50" rx="34.5" ry="37" />
      </svg>
      {children}
      <div className="performance glass">
        <div className="performing">
        <div className="lines">
          {leaving && <Line key={`${leaving.language}-${leaving.delivery}-out`} shown={leaving} state="out" />}
          <Line key={key} shown={shown} state={leaving ? "in" : "first"} saying={playing} />
        </div>
          <button type="button" className="button hear" onClick={() => play(now.current)}><Icon name={playing ? "stop" : "play"} solid /><span>{playing ? "Stop" : "Hear it"}</span></button>
        </div>
        <p className="meaning" key={`${key}-en`}>{en}</p>
        <div className="controls-row">
        <div className="deliveries" role="group" aria-label="How the line is said">
          <div className="options">
            {deliveries.map((d) => {
              const on = shown.delivery === d.id;
              return (
                <button key={d.id} type="button" className={`option ${d.id}`} aria-pressed={on} onClick={() => play({ ...now.current, delivery: d.id })}>
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="tongues" role="group" aria-label="Language of the dialogue">
          {heroLanguages.map((code) => (
            <button key={code} type="button" lang={languages[code].html} aria-pressed={shown.language === code} onClick={() => { setMoving(false); play({ ...now.current, language: code }); }}>{languages[code].own}</button>
          ))}
          <button type="button" className="still" aria-label={moving ? "Pause the changing languages" : "Play the changing languages"} onClick={() => setMoving(!moving)}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={moving ? "M8 6v12M16 6v12" : "M8 5.5v13l10.5-6.5L8 5.5Z"} /></svg>
          </button>
        </div>
        </div>
        <p className="note">
          <span role="status">{playing ? deliveries.find((d) => d.id === shown.delivery)?.note : ""}</span>
          {!playing && <span>These are AI voices. <a href="#voice">Hear it in yours</a></span>}
        </p>
        {error && <p className="note" role="alert">{error}</p>}
      </div>
      <div className="made">
        <h2 id="made-title">Made with Sarvam</h2>
        <ul aria-labelledby="made-title">
          {tools.map((tool, i) => (
            <li key={tool.icon} data-live={(playing && tool.icon === "voice") || undefined} style={{ "--x": `${tool.x}%`, "--y": `${tool.y}%`, "--tilt": `${tool.tilt}deg`, "--i": i, "--arc": tool.arc, "--far": Math.abs(tool.arc - 3) } as React.CSSProperties}>
              <span className="tile"><img src={`/tools/${tool.icon}.svg`} alt="" width={40} height={40} /></span>
              <span className="tag">{tool.short ?? tool.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const steps = [
  {
    name: "Calm",
    te: "ఇక్కడి నుంచి వెళ్ళిపో.",
    en: "Leave this place.",
  },
  {
    name: "Firm",
    te: "వెళ్ళిపో... ఇంకా టైమ్ ఉంది.",
    en: "Leave. You still have time.",
  },
  {
    name: "Threatening",
    te: "వెళ్ళే దారి నీకు తెలుసు... పంపించడం నాకు తెలుసు.",
    en: "You know the way out. I know how to send you.",
  },
  {
    name: "Explosive",
    te: "నడిచి వచ్చావ్... నడిచి వెళ్ళే ఛాన్స్ ఇదే లాస్ట్!",
    en: "You walked in. This is your last chance to walk out.",
  },
];

export function Push() {
  const [level, setLevel] = useState(0);
  const step = steps[level];

  return (
    <div className="push" data-level={level}>
      <div className="push-line" aria-live="polite">
        <p className="spoken" lang="te">
          {step.te}
        </p>
        <p className="meaning">{step.en}</p>
      </div>
      <div className="dial">
        <label htmlFor="intensity">Intensity</label>
        <output htmlFor="intensity">{step.name}</output>
        <input
          id="intensity"
          type="range"
          min={0}
          max={steps.length - 1}
          step={1}
          value={level}
          aria-valuetext={step.name}
          onChange={(e) => setLevel(Number(e.target.value))}
        />
      </div>
    </div>
  );
}
