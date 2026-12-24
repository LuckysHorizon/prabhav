"use client";

import { useEffect, useRef, useState } from "react";
import { languageCodes, languages, type Language, type SceneInput, type Take, type TakesEvent } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { Scanner, type Picked } from "./scan.tsx";
import { explain, follow } from "./stream.ts";

const examples: (SceneInput & { name: string })[] = [
  {
    name: "Twenty against one", language: "te-IN", speaker: "man",
    scene: "ఒక action scene. Hero ఒక్కడే, villains ఇరవై మంది. Hero ఇప్పుడే villain తమ్ముడిని కొట్టాడు. ఇప్పుడు villain gang తో వచ్చి చుట్టుముట్టాడు. Hero కి భయం లేదు. Audience కి goosebumps రావాలి.",
  },
  {
    name: "The uninvited guest", language: "hi-IN", speaker: "man",
    scene: "एक शादी में villain बिना बुलाए आ जाता है. दुल्हन के पिता ने उसे दस साल पहले धोखा दिया था. उसे देखते ही पिता के हाथ से मिठाई गिर जाती है. Villain एक लड्डू उठाता है और बोलता है.",
  },
  {
    name: "Last day on the bus", language: "ta-IN", speaker: "woman",
    scene: "ஒரு shy college பொண்ணு. ரெண்டு வருஷமா அதே bus-ல ஒரு பையன் கூட வர்றா, ஆனா பேசினதே இல்ல. இன்னிக்கு அவனோட கடைசி நாள். அவன் stop வரப்போகுது.",
  },
  {
    name: "Goodbye at 5 am", language: "te-IN", speaker: "woman",
    scene: "A mother sees her son off at a village bus stand at 5 am. He is leaving for Dubai for three years. She has packed him pickle. She refuses to cry in front of him.",
  },
];

const steps = {
  writing: "Three writers are drafting 24 lines",
  choosing: "Picking the ones that hit hardest",
  directing: "Directing the performances",
};

const feelings = {
  cold: "cold", warm: "warm", joyful: "joyful", sad: "sad", angry: "angry",
  afraid: "afraid", unsure: "unsure", whisper: "whispered", shout: "shouted",
};
const techniqueNames = {
  wordplay: "Wordplay", reversal: "Reversal", understatement: "Understatement", politeness: "Dangerous politeness",
  counting: "Counting", image: "One image", silence: "Left unsaid", confession: "Confession",
};

type Sound = { url: string; times: number[]; backup: boolean };
const draftKey = "prabhav:scene";

// One take plays at a time across the page.
let stopOther: (() => void) | null = null;

export function Studio() {
  const [scene, setScene] = useState("");
  const [language, setLanguage] = useState<Language>("te-IN");
  const [speaker, setSpeaker] = useState<"man" | "woman">("man");
  const [step, setStep] = useState<keyof typeof steps | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<{ takes: Take[]; more: Take[] } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) ?? "null");
      if (typeof saved?.scene === "string") {
        setScene(saved.scene);
        if (languageCodes.includes(saved.language)) setLanguage(saved.language);
        if (saved.speaker === "man" || saved.speaker === "woman") setSpeaker(saved.speaker);
      }
    } catch { /* Nothing saved, or storage is off. */ }
  }, []);
  useEffect(() => {
    if (!scene) return;
    try { localStorage.setItem(draftKey, JSON.stringify({ scene, language, speaker })); } catch { /* Storage is off. */ }
  }, [scene, language, speaker]);
  useEffect(() => {
    if (!result) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, [result]);

  function fill(picked: Picked) {
    setScene(picked.scene);
    setLanguage(picked.language);
    if (picked.speaker) setSpeaker(picked.speaker);
    setMessage(picked.message);
    setError("");
    field.current?.focus({ preventScroll: true });
    field.current?.scrollIntoView({ block: "center" });
  }

  async function write(event: React.FormEvent) {
    event.preventDefault();
    if (step) return;
    if (scene.trim().length < 8) {
      setError("Tell me a little more about the scene.");
      field.current?.focus();
      return;
    }
    stopOther?.();
    setError("");
    setMessage("");
    setResult(null);
    setStep("writing");
    try {
      const response = await fetch("/api/takes", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scene, language, speaker } satisfies SceneInput),
      });
      let finished = false;
      await follow<TakesEvent>(response, (update) => {
        if ("step" in update) setStep(update.step);
        else { setResult(update); finished = true; }
      });
      if (!finished) throw new Error("The connection dropped. Your scene is safe. Try again.");
    } catch (problem) {
      setError(explain(problem));
    } finally {
      setStep(null);
    }
  }

  return (
    <>
      <form className="opening" onSubmit={write} noValidate>
        <h1><label htmlFor="scene">What&rsquo;s happening in your scene?</label></h1>
        <p id="hint">Who is there, what just happened, and what should the audience feel? Mix languages freely.</p>
        <textarea
          id="scene" ref={field} value={scene} rows={5} maxLength={4000}
          aria-describedby={error ? "hint problem" : "hint"} aria-invalid={Boolean(error) && scene.trim().length < 8}
          onChange={(e) => setScene(e.target.value)}
        />
        <p className="message" role="status">{message}</p>
        <Scanner onPick={fill} />
        <div className="tries">
          <span id="tries">Or start from one of these</span>
          <ul aria-labelledby="tries">
            {examples.map((e) => (
              <li key={e.name}>
                <button type="button" className="quiet-button" onClick={() => {
                  setScene(e.scene); setLanguage(e.language); setSpeaker(e.speaker); setError(""); setMessage("");
                }}>{e.name}</button>
              </li>
            ))}
          </ul>
        </div>
        <div className="choices">
          <fieldset>
            <legend>Lines in</legend>
            <div className="options">
              {languageCodes.map((code) => (
                <label key={code} className="option">
                  <input type="radio" name="language" checked={language === code} onChange={() => setLanguage(code)} />
                  <span lang={languages[code].html}>{languages[code].own}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Spoken by</legend>
            <div className="options">
              {(["man", "woman"] as const).map((who) => (
                <label key={who} className="option">
                  <input type="radio" name="speaker" checked={speaker === who} onChange={() => setSpeaker(who)} />
                  <span>{who === "man" ? "A man" : "A woman"}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <button className="button go" aria-disabled={Boolean(step)}>{step ? "Writing…" : result ? "Write new lines" : "Write the lines"}</button>
        <p className="progress" role="status">{step ? steps[step] : ""}</p>
        {error && <p className="problem" id="problem" role="alert">{error}</p>}
      </form>

      {result && (
        <section className="results" aria-labelledby="takes-title">
          <h2 id="takes-title" ref={heading} tabIndex={-1}>Three takes. Which one lands?</h2>
          <ol className="take-list">
            {result.takes.map((t) => <li key={t.id}><TakeView take={t} ready /></li>)}
          </ol>
          {result.more.length > 0 && (
            <details className="more">
              <summary>{result.more.length} more lines from this scene</summary>
              <ol className="take-list small">
                {result.more.map((t) => <li key={t.id}><TakeView take={t} /></li>)}
              </ol>
            </details>
          )}
        </section>
      )}
    </>
  );
}

/** `ready` loads the voice straight away. Otherwise it is made on the first press, to save cost. */
function TakeView({ take, ready = false }: { take: Take; ready?: boolean }) {
  const choices = voices[take.language][take.speaker];
  const [voice, setVoice] = useState(choices[0].id);
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const [beat, setBeat] = useState(-1);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const cache = useRef(new Map<string, Promise<Sound>>());
  const audio = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);

  function load(id: string) {
    const known = cache.current.get(id);
    if (known) return known;
    const made = (async (): Promise<Sound> => {
      const response = await fetch("/api/speak", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ take, voice: id }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      return {
        url: URL.createObjectURL(await response.blob()),
        times: (response.headers.get("X-Beat-Times") ?? "0").split(",").map(Number),
        backup: response.headers.get("X-Voice") === "backup",
      };
    })();
    cache.current.set(id, made);
    made.catch(() => cache.current.delete(id)); // A failed take can be tried again.
    return made;
  }

  useEffect(() => {
    const kept = cache.current;
    if (ready) load(voice).catch(() => {});
    return () => {
      turn.current++;
      audio.current?.pause();
      for (const sound of kept.values()) sound.then((s) => URL.revokeObjectURL(s.url), () => {});
      kept.clear();
    };
    // Runs once for each take: choosing another voice waits for Play.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stop() {
    turn.current++;
    audio.current?.pause();
    audio.current = null;
    setState("idle");
    setBeat(-1);
  }

  function again() {
    cache.current.get(voice)?.then((s) => URL.revokeObjectURL(s.url), () => {});
    cache.current.delete(voice);
    stop();
    play();
  }

  async function play(id = voice) {
    if (stopOther !== stop) stopOther?.();
    stopOther = stop;
    const mine = ++turn.current;
    setError("");
    setState("loading");
    try {
      const sound = await load(id);
      if (mine !== turn.current) return;
      const player = new Audio(sound.url);
      audio.current = player;
      const follow = () => {
        if (mine !== turn.current) return;
        setBeat(sound.times.findLastIndex((t) => t <= player.currentTime + 0.05));
        requestAnimationFrame(follow);
      };
      player.onended = () => { if (mine === turn.current) stop(); };
      await player.play();
      if (mine !== turn.current) { player.pause(); return; }
      setState("playing");
      follow();
    } catch (problem) {
      if (mine !== turn.current) return;
      stop();
      setError(problem instanceof Error && !(problem instanceof TypeError) && problem.name !== "NotAllowedError"
        ? problem.message : "This take couldn't be played. Try again.");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${take.text}\n${take.meaning}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Copying isn't allowed here. Select the line and copy it instead.");
    }
  }

  const active = state !== "idle";
  const summary = [...new Set(take.beats.map((b) => feelings[b.emotion]))].join(", then ");
  return (
    <article className="take" data-playing={state === "playing" || undefined}>
      <h3>{techniqueNames[take.technique]}, <span>{summary}</span></h3>
      <p className="line" lang={languages[take.language].html}>
        {take.beats.map((b, i) => (
          <span key={i} className="beat" data-emotion={b.emotion} data-now={beat === i || undefined}>{b.text}{" "}</span>
        ))}
      </p>
      {take.language !== "en-IN" && <p className="meaning">{take.meaning}</p>}
      <p className="direction"><span>Director&rsquo;s note:</span> {take.note}</p>
      <div className="controls">
        <button type="button" className="button play" onClick={() => (active ? stop() : play())}>
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            {active ? <rect x="4" y="4" width="12" height="12" rx="2" /> : <path d="M5 3.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 5 3.2Z" />}
          </svg>
          {state === "loading" ? "Getting ready…" : state === "playing" ? "Stop" : "Play"}
          <span className="hidden"> this take</span>
        </button>
        <label className="voice">
          <span>Voice</span>
          <select value={voice} onChange={(e) => { stop(); setVoice(e.target.value); }}>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}{c.home === languages[take.language].name || take.language === "en-IN" ? "" : ` (${c.home} accent)`}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="quiet-button" aria-disabled={state === "loading"} onClick={() => { if (state !== "loading") again(); }}>Another take</button>
        <button type="button" className="quiet-button" onClick={copy}>{copied ? "Copied" : "Copy line"}</button>
      </div>
      <p className="problem" role="alert">{error}</p>
    </article>
  );
}
