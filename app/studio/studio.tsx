"use client";

import { useEffect, useRef, useState } from "react";
import { languageCodes, languages, type Draft, type Language, type Question, type SceneInput, type Take, type TakesEvent } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { ActorVoice, type Actor } from "./actor.tsx";
import { Questions, type Answers } from "./questions.tsx";
import { quiet } from "./record.ts";
import { useScanner, type Picked } from "./scan.tsx";
import { Speak } from "./speak.tsx";
import { explain, follow } from "./stream.ts";
import type { Voice } from "./take.tsx";
import { Versions } from "./versions.tsx";

type Scene = Omit<SceneInput, "answers">;

const examples: (Scene & { name: string })[] = [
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
  asking: "Reading your scene",
  writing: "Two writers are drafting 16 lines",
  choosing: "Picking the ones that hit hardest",
  directing: "Directing the performances",
};

type Result = { input: Scene; takes: Take[]; more: Draft[] };
const draftKey = "prabhav:scene";
const same = (a: Scene, b: Scene) => a.scene === b.scene && a.speaker === b.speaker && a.language === b.language;

export function Studio() {
  const [scene, setScene] = useState("");
  const [language, setLanguage] = useState<Language>("te-IN");
  const [speaker, setSpeaker] = useState<"man" | "woman">("man");
  const [step, setStep] = useState<keyof typeof steps | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [actor, setActor] = useState<(Actor & { key: string }) | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  // Asked once for each scene. Writing it again uses the same answers.
  const asked = useRef<{ input: Scene; answers: Answers } | null>(null);
  const scanner = useScanner(fill);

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

  function change(text: string) {
    setScene(text.slice(0, 4000));
    setQuestions([]);
    setMessage("");
    setError("");
  }

  function fill(picked: Picked) {
    change(picked.scene);
    setLanguage(picked.language);
    if (picked.speaker) setSpeaker(picked.speaker);
    setMessage(picked.message);
    field.current?.focus({ preventScroll: true });
    field.current?.scrollIntoView({ block: "center" });
  }

  async function begin(event: React.FormEvent) {
    event.preventDefault();
    if (step) return;
    if (scene.trim().length < 8) {
      setError("Tell me a little more about the scene.");
      field.current?.focus();
      return;
    }
    quiet();
    setError("");
    setMessage("");
    const input = { scene, language, speaker };
    if (asked.current && same(asked.current.input, input)) return write(input, asked.current.answers);

    setStep("asking");
    setQuestions([]);
    try {
      const response = await fetch("/api/questions", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), signal: AbortSignal.timeout(6000),
      });
      const list: Question[] = response.ok ? (await response.json()).questions : [];
      if (list.length) {
        setStep(null);
        setQuestions(list);
        return;
      }
    } catch { /* Questions help, but the lines matter more. */ }
    await write(input, []);
  }

  async function write(input: Scene, answers: Answers) {
    quiet();
    asked.current = { input, answers };
    setQuestions([]);
    setResult(null);
    setStep("writing");
    try {
      const response = await fetch("/api/takes", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, answers }),
      });
      let finished = false;
      await follow<TakesEvent>(response, (update) => {
        if ("step" in update) setStep(update.step);
        else { setResult({ input, ...update }); finished = true; }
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
      <form className="opening" onSubmit={begin} noValidate>
        <h1><label htmlFor="scene">What&rsquo;s happening in your scene?</label></h1>
        <p id="hint">Who is there, what just happened, and what should the audience feel? Mix languages freely.</p>

        <div className="setup">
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

        <div className="frame">
          <div className="composer">
            <textarea
              id="scene" ref={field} value={scene} rows={4} maxLength={4000} placeholder="Type it, say it, or scan a page"
              aria-describedby={error ? "hint problem" : "hint"} aria-invalid={Boolean(error) && scene.trim().length < 8}
              onChange={(e) => change(e.target.value)}
            />
            <div className="tools">
              <Speak label="Speak" onText={(text) => { change([scene.trim(), text].filter(Boolean).join(" ")); setMessage("We wrote down what you said. Check it, then write the lines."); }} />
              {scanner.button}
              <button className="button go" aria-disabled={Boolean(step)}>{step ? "Working…" : result ? "Write new lines" : "Write the lines"}</button>
            </div>
          </div>
        </div>
        <p className="message" role="status">{step ? steps[step] : message}</p>
        {step && <span className="working" aria-hidden="true" />}
        {error && <p className="problem" id="problem" role="alert">{error}</p>}
        {scanner.panel}
        {!result && !step && !questions.length && (
          <div className="tries">
            <span id="tries">Or start from one of these</span>
            <ul aria-labelledby="tries">
              {examples.map((e) => (
                <li key={e.name}>
                  <button type="button" className="tool" onClick={() => { change(e.scene); setLanguage(e.language); setSpeaker(e.speaker); }}>{e.name}</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </form>

      {questions.length > 0 && <Questions list={questions} onDone={(answers) => write({ scene, language, speaker }, answers)} />}
      {result && <Results key={result.takes[0]?.id} result={result} actor={actor} onActor={setActor} />}
    </>
  );
}

function Results({ result, actor, onActor }: {
  result: Result; actor: (Actor & { key: string }) | null; onActor: (actor: (Actor & { key: string }) | null) => void;
}) {
  const { language, speaker } = result.input;
  const choices = voices[language][speaker];
  const [chosen, setChosen] = useState(actor?.key ?? choices[0].id);
  const [lending, setLending] = useState(false);
  const [notice, setNotice] = useState("");
  // The first take is made straight away, and each one after it while the one before is playing.
  const [made, setMade] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const lend = useRef<HTMLButtonElement>(null);
  const voice: Voice = actor && chosen === actor.key ? { key: actor.key, actor } : { key: chosen };

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, []);

  return (
    <section className="results" aria-labelledby="takes-title">
      <h2 id="takes-title" ref={heading} tabIndex={-1}>Three takes. Which one lands?</h2>
      <div className="frame">
        <div className="sheet">
          <div className="cast">
            <fieldset>
              <legend>Voice</legend>
              <div className="pills">
                {choices.map((c) => (
                  <label key={c.id} className="pill">
                    <input type="radio" name="voice" checked={chosen === c.id} onChange={() => { setChosen(c.id); setNotice(""); }} />
                    <span>{c.name}{c.home === languages[language].name || language === "en-IN" ? "" : `, ${c.home} accent`}</span>
                  </label>
                ))}
                {actor && (
                  <label className="pill">
                    <input type="radio" name="voice" checked={chosen === actor.key} onChange={() => setChosen(actor.key)} />
                    <span>Your actor, AI copy</span>
                  </label>
                )}
              </div>
            </fieldset>
            {!lending && (
              <div className="lend">
                <button type="button" ref={lend} className="button light" onClick={() => { quiet(); setNotice(""); setLending(true); }}>
                  {actor ? "Record a different actor" : "Use your actor’s voice"}
                </button>
                {actor && <button type="button" className="tool" onClick={() => {
                  if (chosen === actor.key) setChosen(choices[0].id);
                  onActor(null);
                  setNotice("The actor’s voice is removed.");
                  lend.current?.focus();
                }}>Remove voice</button>}
              </div>
            )}
          </div>
          {lending && <ActorVoice start={language}
            onClose={() => { setLending(false); requestAnimationFrame(() => lend.current?.focus()); }}
            onReady={(ready) => {
              const key = crypto.randomUUID();
              onActor({ ...ready, key });
              setChosen(key);
              setLending(false);
              setNotice("The voice is ready. Press Play on any take to hear it.");
              requestAnimationFrame(() => lend.current?.focus());
            }} />}
          <p className="message" role="status">{notice}</p>
          <ol className="take-list">
            {result.takes.map((t, i) => (
              <li key={t.id}><Versions first={t} scene={result.input.scene} voice={voice} ready={i <= made} onPlay={() => setMade((n) => Math.max(n, i + 1))} /></li>
            ))}
          </ol>
          {result.more.length > 0 && <More result={result} voice={voice} />}
        </div>
      </div>
    </section>
  );
}

/** The next best lines. They are directed only when someone opens them. */
function More({ result, voice }: { result: Result; voice: Voice }) {
  const [takes, setTakes] = useState<Take[] | null>(null);
  const [error, setError] = useState("");
  const asked = useRef(false);

  async function open() {
    if (asked.current) return;
    asked.current = true;
    setError("");
    try {
      const response = await fetch("/api/more", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scene: result.input.scene, drafts: result.more }),
      });
      const reply = await response.json().catch(() => null);
      if (!response.ok || !reply?.takes) throw new Error(reply?.error ?? "These lines couldn't be opened. Try again.");
      setTakes(reply.takes);
    } catch (problem) {
      asked.current = false;
      setError(explain(problem));
    }
  }

  return (
    <details className="more" onToggle={(e) => { if (e.currentTarget.open) open(); }}>
      <summary>{result.more.length === 1 ? "1 more line from this scene" : `${result.more.length} more lines from this scene`}</summary>
      {error && <p className="problem" role="alert">{error} <button type="button" className="tool" onClick={open}>Try again</button></p>}
      <ol className="take-list small">
        {takes
          ? takes.map((t) => <li key={t.id}><Versions first={t} scene={result.input.scene} voice={voice} /></li>)
          : result.more.map((d) => <li key={d.signature}><p className="line" lang={languages[d.language].html}>{d.text}</p></li>)}
      </ol>
      <span className="hidden" role="status">{takes ? "The lines are ready to play" : ""}</span>
    </details>
  );
}
