"use client";

import { useEffect, useId, useRef, useState } from "react";
import { languages, type Language } from "../lib/types.ts";
import { mannerOf, previewOf, voices } from "../lib/voices.ts";
import { Icon } from "./studio/icons.tsx";
import { playFile, quiet, takeOver } from "./studio/record.ts";
import "./cast.css";

/** Plays the short recording of a voice. `busy` is the voice being heard now. */
export function usePreview() {
  const [playing, setPlaying] = useState(""), [problem, setProblem] = useState("");
  const now = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => now.current?.pause(), []);
  const hear = async (language: Language, id: string) => {
    if (playing === id) { quiet(); return; }
    let on = true;
    const sound = new Audio(previewOf(language, id)), stop = () => { on = false; sound.pause(); setPlaying((p) => p === id ? "" : p); };
    takeOver(stop);
    now.current = sound;
    sound.onended = stop;
    setProblem(""); setPlaying(id);
    try { await playFile(sound, () => on); } catch (error) {
      stop();
      if ((error as Error).name !== "AbortError") setProblem((error as Error).message);
    }
  };
  return { playing, problem, hear };
}

/** Where a voice is from, when it isn't at home in this language, and what it was made for. */
const about = (language: Language, v: (typeof voices)[Language]["man"][number]) =>
  [mannerOf(v), v.home === languages[language].name || language === "en-IN" ? "" : `${v.home} accent`].filter(Boolean).join(", ");

/** Every voice for a language, each of which can be heard before it is chosen. */
export function VoicePick({ label, hint, language, speaker, value, onChange, disabled, extra = [] }: {
  label: string; /** For screen readers, when the label alone doesn't say whose voice it is. */ hint?: string;
  language: Language; speaker: "man" | "woman"; value: string; onChange: (id: string) => void; disabled?: boolean;
  /** Voices that aren't ours, such as the person's own copy. */ extra?: { value: string; name: string }[];
}) {
  const id = useId(), dialog = useRef<HTMLDialogElement>(null), { playing, problem, hear } = usePreview();
  const list = voices[language][speaker], chosen = list.find((v) => v.id === value);
  const name = chosen?.name ?? extra.find((x) => x.value === value)?.name ?? list[0].name;
  const close = () => dialog.current?.close();
  return (
    <div className="pick">
      <span aria-hidden="true">{label}</span>
      <button type="button" className="pick-open" aria-haspopup="dialog" aria-label={`${hint ?? label}: ${name}. Hear and change voices`} disabled={disabled} onClick={() => { quiet(); dialog.current?.showModal(); dialog.current?.querySelector<HTMLInputElement>("input:checked")?.focus(); }}>
        <Icon name="sound" /><span>{name}</span><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
      </button>
      <dialog ref={dialog} className="cast-sheet" aria-labelledby={`${id}t`} onClose={quiet} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
        <div>
          <header><h2 id={`${id}t`}>Choose a voice</h2><button type="button" className="tool" onClick={close}>Done</button></header>
          <p>Each one says a happy line, then an angry one. Listening is free.</p>
          <ul>
            {[...extra.map((x) => ({ id: x.value, name: x.name, note: "", ours: false })), ...list.map((v) => ({ id: v.id, name: v.name, note: about(language, v), ours: true }))].map((v) => (
              <li key={v.id} data-playing={playing === v.id || undefined}>
                <label><input type="radio" name={id} checked={(chosen || extra.some((x) => x.value === value) ? value : list[0].id) === v.id} onChange={() => onChange(v.id)} /><i aria-hidden="true" /><span><strong>{v.name}</strong>{v.note && <small>{v.note}</small>}</span></label>
                {v.ours && <button type="button" className="tool" aria-label={playing === v.id ? `Stop ${v.name}` : `Hear ${v.name}`} onClick={() => hear(language, v.id)}><Icon name={playing === v.id ? "stop" : "play"} solid />{playing === v.id ? "Stop" : "Hear"}</button>}
              </li>
            ))}
          </ul>
          {problem && <p className="problem" role="alert">{problem}</p>}
          <small className="cast-note">These are AI voices, made with Sarvam&rsquo;s latest TTS model.</small>
        </div>
      </dialog>
    </div>
  );
}
