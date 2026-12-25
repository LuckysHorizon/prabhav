"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { languageCodes, languages, type Change, type Language, type Take } from "../../lib/types.ts";
import type { PlaceId } from "../../lib/places.ts";
import { voices } from "../../lib/voices.ts";
import type { Version } from "./library.ts";
import { Pitch } from "./pitch.tsx";
import { quiet } from "./record.ts";
import { explain } from "./stream.ts";
import type { Voice } from "./sound.ts";
import { TakeView } from "./take.tsx";

const pushes: [Exclude<Change, "carry">, string][] = [
  ["intense", "More intense"], ["shorter", "Shorter"], ["local", "More local"], ["surprising", "More surprising"],
];

/** One of our voices may not exist in the new language. An actor's own voice speaks them all. */
const fits = (voice: Voice, take: Take): Voice => {
  const list = voices[take.language][take.speaker];
  return voice.actor || list.some((v) => v.id === voice.key) ? voice : { key: list[0].id };
};

/** A take and everything it was changed into. Nothing is lost: every version stays one tap away. */
export function Versions({ first, scene, place, voice, kept = [], onKeep, ready, onPlay }: {
  first: Take; scene: string; place: PlaceId; voice: Voice; kept?: Version[]; onKeep: (versions: Version[]) => void; ready?: boolean; onPlay?: () => void;
}) {
  const [all, setAll] = useState<Version[]>([{ take: first, name: "First take", from: "" }, ...kept]);
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [pitching, setPitching] = useState(false);
  const film = useRef<HTMLDivElement>(null);
  const working = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const { take } = all[at];
  // The language button just pressed is gone once its line arrives, so focus moves to the new version.
  useEffect(() => {
    if (at > 0 && document.activeElement === document.body) list.current?.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true });
  }, [at]);

  async function change(kind: Change, language: Language, name: string) {
    if (working.current) return;
    // A language we already have opens straight away.
    const known = kind === "carry" ? all.findIndex((v) => v.from === take.id && v.take.language === language) : -1;
    if (known >= 0) { show(known); return; }
    working.current = true;
    quiet();
    setBusy(name);
    setStatus(kind === "carry" ? `Rebuilding the line in ${name}` : "Rewriting the line");
    setError("");
    try {
      const response = await fetch("/api/rework", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scene, take, change: kind, language, place }),
      });
      const reply = await response.json().catch(() => null);
      if (!response.ok || !reply?.take) throw new Error(reply?.error ?? "This line couldn't be changed. Try again.");
      const count = all.filter((v) => v.name.startsWith(name)).length;
      const next = [...all, { take: reply.take, name: count ? `${name} ${count + 1}` : name, from: take.id }];
      setAll(next);
      onKeep(next.slice(1));
      setPitching(false);
      setAt(all.length);
      setStatus("The new line is ready. Press Play to hear it.");
    } catch (problem) {
      setStatus("");
      setError(explain(problem));
    } finally {
      working.current = false;
      setBusy("");
    }
  }

  function show(i: number) {
    quiet();
    setPitching(false);
    setAt(i);
    setStatus("");
    setError("");
  }

  // The newest version in each other language, for a video that carries the line across.
  const inOther = languageCodes.filter((c) => c !== take.language)
    .flatMap((c) => all.filter((v) => v.take.language === c).slice(-1)).map((v) => ({ take: v.take, voice: fits(voice, v.take) }));

  return (
    <>
      {/* Hidden versions stay loaded, so a voice is never paid for twice. */}
      <div ref={film}>
      {all.map((v, i) => (
        <div key={v.take.id} hidden={i !== at}>
          <TakeView take={v.take} voice={fits(voice, v.take)} ready={ready && i === 0} onPlay={onPlay}>
            {!pitching && <button type="button" className="tool" data-film onClick={() => { quiet(); setPitching(true); }}>Make a video</button>}
            {!pitching && <Link className="tool" href="/rehearse" onClick={() => { quiet(); try { sessionStorage.setItem("prabhav-rehearse", JSON.stringify({ scene, line: v.take.text, language: v.take.language })); } catch { /* The page still opens, without the line. */ } }}>Rehearse it</Link>}
          </TakeView>
        </div>
      ))}
      </div>
      {pitching && <Pitch key={take.id} main={{ take, voice: fits(voice, take) }} others={inOther} onClose={() => {
        setPitching(false);
        requestAnimationFrame(() => film.current?.querySelector<HTMLElement>("div:not([hidden]) [data-film]")?.focus());
      }} />}
      <div className="change">
        <div className="change-row" role="group" aria-label="Push this line">
          <span aria-hidden="true">Push it</span>
          {pushes.map(([kind, name]) => (
            <button key={kind} type="button" className="tool" aria-disabled={Boolean(busy)} onClick={() => change(kind, take.language, name)}>{busy === name ? "Rewriting…" : name}</button>
          ))}
        </div>
        <div className="change-row" role="group" aria-label="Hear this line in another language">
          <span aria-hidden="true">Say it in</span>
          {languageCodes.filter((c) => c !== take.language).map((c) => (
            <button key={c} type="button" className="tool" aria-disabled={Boolean(busy)} onClick={() => change("carry", c, languages[c].name)}>
              {busy === languages[c].name ? "Rebuilding…" : <span lang={languages[c].html}>{languages[c].own}</span>}
            </button>
          ))}
        </div>
        {all.length > 1 && (
          <div className="change-row" role="group" aria-label="Versions of this line" ref={list}>
            <span aria-hidden="true">Versions</span>
            {all.map((v, i) => (
              <button key={v.take.id} type="button" className="tool" aria-current={i === at || undefined} onClick={() => show(i)}>{v.name}</button>
            ))}
          </div>
        )}
        <p className="message" role="status">{status}</p>
        {error && <p className="problem" role="alert">{error}</p>}
      </div>
    </>
  );
}
