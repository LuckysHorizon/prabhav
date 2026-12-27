"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { moodIds, moods, placeIds, placeIn, places, placesIn, type Mood, type PlaceId } from "../../lib/places.ts";
import { languageCodes, languages, type Language, type Question, type Reading, type SceneInput, type Take, type TakesEvent } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { ActorVoice } from "./actor.tsx";
import { Pick, tongues } from "../pick.tsx";
import { setMine, useMine, type Mine } from "./mine.ts";
import { forget, keep, list as listScenes, type Saved, type Version } from "./library.ts";
import { Questions, type Answers } from "./questions.tsx";
import { quiet } from "./record.ts";
import { useScanner, type Picked } from "./scan.tsx";
import { Icon } from "./icons.tsx";
import { Speak } from "./speak.tsx";
import { explain, follow } from "./stream.ts";
import { Shelf } from "./shelf.tsx";
import type { Voice } from "./sound.ts";
import { Versions } from "./versions.tsx";

type Scene = Omit<SceneInput, "answers" | "reading">;

const examples: (Scene & { name: string })[] = [
  {
    name: "Twenty against one", language: "te-IN", speaker: "man", place: "everyday", mood: "mass",
    scene: "ఒక action scene. Hero ఒక్కడే, villains ఇరవై మంది. Hero ఇప్పుడే villain తమ్ముడిని కొట్టాడు. ఇప్పుడు villain gang తో వచ్చి చుట్టుముట్టాడు. Hero కి భయం లేదు. Audience కి goosebumps రావాలి.",
  },
  {
    name: "The last two bullocks", language: "te-IN", speaker: "man", place: "telangana", mood: "village",
    scene: "A village near Karimnagar. A moneylender comes to take an old farmer's last two bullocks in front of the whole village. The farmer's son has just come home from the city. He steps between the moneylender and the bullocks.",
  },
  {
    name: "The uninvited guest", language: "hi-IN", speaker: "man", place: "everyday", mood: "thriller",
    scene: "एक शादी में villain बिना बुलाए आ जाता है. दुल्हन के पिता ने उसे दस साल पहले धोखा दिया था. उसे देखते ही पिता के हाथ से मिठाई गिर जाती है. Villain एक लड्डू उठाता है और बोलता है.",
  },
  {
    name: "Last day on the bus", language: "ta-IN", speaker: "woman", place: "everyday", mood: "romance",
    scene: "ஒரு shy college பொண்ணு. ரெண்டு வருஷமா அதே bus-ல ஒரு பையன் கூட வர்றா, ஆனா பேசினதே இல்ல. இன்னிக்கு அவனோட கடைசி நாள். அவன் stop வரப்போகுது.",
  },
  {
    name: "Goodbye at 5 am", language: "te-IN", speaker: "woman", place: "everyday", mood: "family",
    scene: "A mother sees her son off at a village bus stand at 5 am. He is leaving for Dubai for three years. She has packed him pickle. She refuses to cry in front of him.",
  },
];

const steps = {
  asking: "Reading your scene",
  writing: "Two writers are drafting 16 lines",
  choosing: "Picking the ones that hit hardest",
  directing: "Directing the performances",
};

const draftKey = "prabhav:scene";
/** The questions and answers still fit when only the way of speaking has changed. */
const same = (a: Scene, b: Scene) => a.scene === b.scene && a.speaker === b.speaker && a.language === b.language && a.mood === b.mood;

export function Studio() {
  const [scene, setScene] = useState("");
  const [language, setLanguage] = useState<Language>("te-IN");
  const [speaker, setSpeaker] = useState<"man" | "woman">("man");
  const [place, setPlace] = useState<PlaceId>("everyday");
  const [mood, setMood] = useState<Mood>("any");
  const [choosing, setChoosing] = useState(false);
  const [step, setStep] = useState<keyof typeof steps | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [reading, setReading] = useState<Reading>();
  const [result, setResult] = useState<{ saved: Saved; fresh: boolean } | null>(null);
  const [shelf, setShelf] = useState<Saved[]>([]);
  /** Words that were in the box when an older scene was opened over them. */
  const [before, setBefore] = useState<Scene | null>(null);
  const actor = useMine();
  const field = useRef<HTMLTextAreaElement>(null);
  // Asked once for each scene. Writing it again uses the same answers.
  const asked = useRef<{ input: Scene; answers: Answers; reading?: Reading } | null>(null);
  const scanner = useScanner(fill), [over, setOver] = useState(false);
  /** What was in the box before they spoke, and every word they really said. */
  const [spoken, setSpoken] = useState<{ before: string; heard: string; now: string } | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) ?? "null");
      if (typeof saved?.scene === "string") {
        setScene(saved.scene);
        if (languageCodes.includes(saved.language)) setLanguage(saved.language);
        if (saved.speaker === "man" || saved.speaker === "woman") setSpeaker(saved.speaker);
        if (placeIds.includes(saved.place)) setPlace(saved.place);
        if (moodIds.includes(saved.mood)) setMood(saved.mood);
      }
    } catch { /* Nothing saved, or storage is off. */ }
    listScenes().then(setShelf, () => {});
  }, []);
  useEffect(() => {
    if (!scene) return;
    try { localStorage.setItem(draftKey, JSON.stringify({ scene, language, speaker, place, mood })); } catch { /* Storage is off. */ }
  }, [scene, language, speaker, place, mood]);

  function speakIn(code: Language) {
    setLanguage(code);
    if (place !== "everyday" && !placesIn[code].includes(place)) setPlace("everyday");
  }
  function put(s: Scene) {
    change(s.scene);
    setLanguage(s.language);
    setSpeaker(s.speaker);
    setPlace(s.place);
    setMood(s.mood);
  }

  /** The newest copy of each scene, so two quick changes never undo each other. */
  const latest = useRef(new Map<string, Saved>());
  function store(saved: Saved) {
    latest.current.set(saved.id, saved);
    setShelf((all) => [saved, ...all.filter((s) => s.id !== saved.id)].sort((a, b) => b.at - a.at));
    keep(saved).catch(() => setMessage("This browser isn't letting us save scenes. Copy the lines you like before you leave."));
  }
  function patch(id: string, update: (s: Saved) => Partial<Saved>) {
    const saved = latest.current.get(id);
    if (saved) store({ ...saved, ...update(saved) });
  }
  function reopen(saved: Saved) {
    quiet();
    const { answers, reading: read, ...input } = saved.input;
    const typed = scene.trim() && !shelf.some((s) => s.input.scene === scene.trim()) ? { scene, language, speaker, place, mood } : null;
    if (typed) setBefore(typed);
    put(input);
    asked.current = { input, answers, reading: read };
    latest.current.set(saved.id, saved);
    setResult({ saved, fresh: false });
  }
  function remove(saved: Saved) {
    latest.current.delete(saved.id);
    setShelf((all) => all.filter((s) => s.id !== saved.id));
    if (result?.saved.id === saved.id) { quiet(); setResult(null); }
    forget(saved).catch(() => {});
    // The list itself is gone once its last scene is.
    requestAnimationFrame(() => (document.getElementById("shelf-title") ?? field.current)?.focus());
  }

  function change(text: string) {
    setScene(text.slice(0, 4000));
    setQuestions([]);
    setMessage("");
    setError("");
  }

  function fill(picked: Picked) {
    change(picked.scene);
    speakIn(picked.language);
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
    const input = { scene: scene.trim(), language, speaker, place, mood };
    if (asked.current && same(asked.current.input, input)) return write(input, asked.current.answers, asked.current.reading);

    setStep("asking");
    setQuestions([]);
    try {
      const response = await fetch("/api/questions", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), signal: AbortSignal.timeout(6000),
      });
      const reply = response.ok ? await response.json() : null;
      const list: Question[] = reply?.questions ?? [];
      if (list.length) {
        setStep(null);
        setReading(reply.reading?.who ? reply.reading : undefined);
        setQuestions(list);
        return;
      }
    } catch { /* Questions help, but the lines matter more. */ }
    await write(input, []);
  }

  async function write(input: Scene, answers: Answers, read?: Reading) {
    quiet();
    setBefore(null);
    asked.current = { input, answers, reading: read };
    setQuestions([]);
    setResult(null);
    setStep("writing");
    try {
      const response = await fetch("/api/takes", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, answers, reading: read }),
      });
      let finished = false;
      await follow<TakesEvent>(response, (update) => {
        if ("step" in update) setStep(update.step);
        else {
          const saved: Saved = { id: crypto.randomUUID(), at: Date.now(), input: { ...input, answers, reading: read }, takes: update.takes, more: update.more, versions: {} };
          store(saved);
          setResult({ saved, fresh: true });
          finished = true;
        }
      });
      if (!finished) throw new Error("The connection dropped. Your scene is safe. Try again.");
    } catch (problem) {
      setError(explain(problem));
    } finally {
      setStep(null);
    }
  }

  // Offered, never assumed: a scene can be set in one place and spoken like another.
  const heard = place === "everyday" ? placeIn(scene, language) : undefined;

  return (
    <>
      <form className="opening" onSubmit={begin} noValidate>
        <h1><label htmlFor="scene">What&rsquo;s happening in your scene?</label></h1>
        <p id="hint">Who is there, what just happened, and what should the audience feel? Mix languages freely.</p>

        <div className="frame">
          <div
            className="composer" data-over={over || undefined}
            onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
            onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); scanner.read([...e.dataTransfer.files]); } setOver(false); }}
            onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); scanner.read([...e.clipboardData.files]); } }}
          >
            <textarea
              id="scene" ref={field} value={scene} rows={4} maxLength={4000} placeholder="Type it, say it, or scan your script"
              aria-describedby={error ? "hint problem" : "hint"} aria-invalid={Boolean(error) && scene.trim().length < 8}
              onChange={(e) => change(e.target.value)}
            />
            {scanner.attached}
            <div className="tools">
              <Speak label="Speak" onText={(text, heard) => {
                const join = (words: string) => [scene.trim(), words].filter(Boolean).join(" ").slice(0, 4000);
                change(join(text));
                setSpoken({ before: scene, heard: join(heard), now: join(text) });
                setMessage("We wrote down what you said. Check it, then write the lines.");
              }} />
              {scanner.button}
              <button className="button go" aria-disabled={Boolean(step)}>{step ? "Working…" : result ? "Write new lines" : questions.length ? "Start again" : "Write the lines"}</button>
            </div>
          </div>
        </div>
        {/* On a phone the four choices are one line until they're wanted. */}
        <button type="button" className="setup-open" aria-expanded={choosing} aria-controls="setup" onClick={() => setChoosing(!choosing)}><Icon name="adjust" /><span><span className="hidden">Change the settings: </span>{[languages[language].name, speaker === "man" ? "a man" : "a woman", place === "everyday" ? "everyday speech" : places[place].name, moods[mood].name.toLowerCase()].join(", ")}</span><Icon name="open" /></button>
        <div className="setup" id="setup" data-open={choosing || undefined}>
          <Pick label="Lines in" wide value={language} options={tongues} onChange={speakIn} />
          <Pick label="Spoken by" wide value={speaker} onChange={setSpeaker} options={[{ value: "man", name: "A man" }, { value: "woman", name: "A woman" }]} />
          {placesIn[language].length > 0 && (
            <Pick<PlaceId> label="Speech" wide value={place} onChange={setPlace} options={[{ value: "everyday", name: `Everyday ${languages[language].name}` }, ...placesIn[language].map((value) => ({ value, name: places[value].name }))]} />
          )}
          <Pick label="Kind of film" value={mood} onChange={setMood} options={moodIds.map((value) => ({ value, name: moods[value].name }))} />
        </div>

        {heard && !step && !questions.length && (
          <p className="hint-place">Your scene is set in {places[heard].name}. <button type="button" className="tool" onClick={() => { setPlace(heard); setMessage(`The lines will sound like ${places[heard].name}.`); field.current?.focus(); }}>Write it in that speech</button></p>
        )}
        {spoken && spoken.now === scene && !step && (
          <p className="hint-place">
            {spoken.heard !== spoken.now && <button type="button" className="tool" onClick={() => { change(spoken.heard); setSpoken({ ...spoken, now: spoken.heard }); setMessage("These are your exact words."); field.current?.focus(); }}>Use my exact words</button>}{" "}
            <button type="button" className="tool" onClick={() => { change(spoken.before); setSpoken(null); setMessage("Your spoken words were taken out."); field.current?.focus(); }}><Icon name="undo" />Undo</button>
          </p>
        )}
        {before && <p className="hint-place">Your unfinished scene is safe. <button type="button" className="tool" onClick={() => { put(before); setBefore(null); field.current?.focus(); }}>Bring it back</button></p>}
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
                  <button type="button" className="tool" onClick={() => put(e)}>{e.name}</button>
                </li>
              ))}
            </ul>
            <p className="hint-place">Know your lines already? <Link href="/rehearse">Rehearse with an AI scene partner</Link></p>
          </div>
        )}
      </form>

      {questions.length > 0 && <Questions list={questions} reading={reading} onDone={(answers, read) => write({ scene: scene.trim(), language, speaker, place, mood }, answers, read)} />}
      {result && <Results key={result.saved.id} saved={result.saved} fresh={result.fresh} actor={actor} onPatch={(update) => patch(result.saved.id, update)} />}
      {shelf.length > 0 && !step && <Shelf scenes={shelf} open={result?.saved.id} onOpen={reopen} onDelete={remove} />}
    </>
  );
}

function Results({ saved, fresh, actor, onPatch }: {
  saved: Saved; fresh: boolean; onPatch: (update: (s: Saved) => Partial<Saved>) => void; actor: Mine | null;
}) {
  const { language, speaker, place, mood, scene } = saved.input;
  const keepVersions = (id: string) => (versions: Version[]) => onPatch((s) => ({ versions: { ...s.versions, [id]: versions } }));
  const setting = [place !== "everyday" && `Spoken like ${places[place].name}`, mood !== "any" && (place === "everyday" ? moods[mood].name : moods[mood].name.toLowerCase())].filter(Boolean).join(", ");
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
      {setting && <p className="setting">{setting}</p>}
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
                    <span>Your recorded voice, AI copy</span>
                  </label>
                )}
              </div>
            </fieldset>
            {!lending && (
              <div className="lend">
                <button type="button" ref={lend} className="button light" onClick={() => { quiet(); setNotice(""); setLending(true); }}>
                  {actor ? "Record a different voice" : "Use your own voice, or your actor’s"}
                </button>
                {actor && <button type="button" className="tool" onClick={() => {
                  if (chosen === actor.key) setChosen(choices[0].id);
                  setMine(null);
                  setNotice("The recorded voice is removed.");
                  lend.current?.focus();
                }}>Remove voice</button>}
              </div>
            )}
          </div>
          {lending && <ActorVoice start={language}
            onClose={() => { setLending(false); requestAnimationFrame(() => lend.current?.focus()); }}
            onReady={(ready) => {
              setChosen(setMine(ready)!.key);
              setLending(false);
              setNotice("The voice is ready. Press Play on any take to hear it.");
              requestAnimationFrame(() => lend.current?.focus());
            }} />}
          <p className="message" role="status">{notice}</p>
          <ol className="take-list">
            {saved.takes.map((t, i) => (
              <li key={t.id}><Versions first={t} scene={scene} place={place} voice={voice} kept={saved.versions[t.id]} onKeep={keepVersions(t.id)} ready={fresh && i <= made} onPlay={() => setMade((n) => Math.max(n, i + 1))} /></li>
            ))}
          </ol>
          {saved.more.length > 0 && <More saved={saved} voice={voice} onOpen={(opened) => onPatch(() => ({ opened }))} keepVersions={keepVersions} />}
        </div>
      </div>
    </section>
  );
}

/** The next best lines. They are directed only when someone opens them. */
function More({ saved, voice, onOpen, keepVersions }: {
  saved: Saved; voice: Voice; onOpen: (takes: Take[]) => void; keepVersions: (id: string) => (versions: Version[]) => void;
}) {
  const { input: { scene, place }, more } = saved;
  const [takes, setTakes] = useState<Take[] | null>(saved.opened ?? null);
  const [error, setError] = useState("");
  const asked = useRef(Boolean(saved.opened));

  async function open() {
    if (asked.current) return;
    asked.current = true;
    setError("");
    try {
      const response = await fetch("/api/more", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scene, drafts: more }),
      });
      const reply = await response.json().catch(() => null);
      if (!response.ok || !reply?.takes) throw new Error(reply?.error ?? "These lines couldn't be opened. Try again.");
      setTakes(reply.takes);
      onOpen(reply.takes);
    } catch (problem) {
      asked.current = false;
      setError(explain(problem));
    }
  }

  return (
    <details className="more" onToggle={(e) => { if (e.currentTarget.open) open(); }}>
      <summary>{more.length === 1 ? "1 more line from this scene" : `${more.length} more lines from this scene`}</summary>
      {error && <p className="problem" role="alert">{error} <button type="button" className="tool" onClick={open}>Try again</button></p>}
      <ol className="take-list small">
        {takes
          ? takes.map((t) => <li key={t.id}><Versions first={t} scene={scene} place={place} voice={voice} kept={saved.versions[t.id]} onKeep={keepVersions(t.id)} /></li>)
          : more.map((d) => <li key={d.signature}><p className="line" lang={languages[d.language].html}>{d.text}</p></li>)}
      </ol>
      <span className="hidden" role="status">{takes ? "The lines are ready to play" : ""}</span>
    </details>
  );
}
