"use client";

import { useRef, useState } from "react";
import * as e from "../../lib/editor.ts";
import { clock } from "../../lib/first.ts";
import { languages, type Drawn, type Language } from "../../lib/types.ts";
import { LetterPicture } from "../editor/captions.tsx";
import type { Library } from "../editor/engine.ts";
import { GradePicture, LookPicture } from "../editor/panels.tsx";
import { gradeNames, styles } from "../looks/looks.ts";
import { letters } from "../looks/letters.ts";
import { Pick, tongues } from "../pick.tsx";
import { Ring } from "../studio/extras.tsx";
import { Icon } from "../studio/icons.tsx";
import { Speak } from "../studio/speak.tsx";

type Change = (next: e.Project, key?: string) => void;

/** Every word on the picture, as plain lines to correct. */
export function Words({ project, onChange, onSeek, onLatin }: { project: e.Project; onChange: Change; onSeek: (at: number) => void; onLatin: (on: boolean) => void }) {
  const titles = project.texts.filter((t) => t.role === "title").sort((a, b) => a.start - b.start), lines = project.texts.filter((t) => t.role === "caption").sort((a, b) => a.start - b.start);
  const box = (t: e.Text, name: string) => (
    <li key={t.id}>
      <button type="button" className="mk-at" onClick={() => onSeek(t.start + Math.min(0.6, t.length / 2))} aria-label={`Show ${clock(t.start)}`}>{clock(t.start)}</button>
      <textarea rows={1} dir="auto" maxLength={300} aria-label={name} value={t.text} onFocus={() => onSeek(t.start + Math.min(0.6, t.length / 2))}
        onChange={(event) => onChange(e.change(project, t.id, { text: event.target.value.replace(/\n/g, " ") }), `text-${t.id}`)}
        onBlur={() => { if (!t.text.trim()) onChange(e.remove(project, t.id)); }} />
    </li>
  );
  const native = lines.some((t) => t.language !== "en-IN");
  return (
    <>
      <h3>Titles</h3>
      {titles.length ? <ul className="mk-lines">{titles.map((t) => box(t, "Title"))}</ul> : <p className="aside">No title on the video.</p>}
      <button type="button" className="tool" onClick={() => { const id = e.newId("t"); onChange({ ...project, off: { ...project.off, title: undefined }, texts: [...project.texts, { id, role: "title", text: "Your title", language: "en-IN", start: 0, length: Math.min(3, e.duration(project)), words: [], place: e.still, keys: [] }] }); onSeek(0.6); }}><Icon name="add" />Add a title</button>
      <h3>Captions</h3>
      {lines.length ? <><p className="aside">Fix a word here and the video changes with it. Empty a line to remove it.</p><ul className="mk-lines">{lines.map((t) => box(t, "Caption"))}</ul></> : <p className="aside">There are no captions yet. Ask for them under Ask.</p>}
      {(native || project.latin) && <label className="tick"><input type="checkbox" checked={Boolean(project.latin)} onChange={(event) => onLatin(event.target.checked)} /><span>Write captions in English letters</span></label>}
    </>
  );
}

export function VoiceChoice({ now, speaker, own, busy, onMake, onOwn }: { now: Language; speaker: "man" | "woman"; /** They talk in it themselves, so their own voice can come back. */ own: boolean; busy: boolean; onMake: (language: Language, speaker: "man" | "woman") => void; onOwn?: () => void }) {
  const [language, setLanguage] = useState<Language>(now), [who, setWho] = useState(speaker);
  return (
    <>
      <p className="aside">{own ? "Your own voice is in the video. You can have an AI voice say the same thing in any of 11 languages." : "An AI voice speaks in this video."}</p>
      <div className="mk-pair">
        <Pick label="Language" value={language} options={tongues} onChange={setLanguage} disabled={busy} />
        <Pick label="Voice" value={who} options={[{ value: "woman", name: "Woman" }, { value: "man", name: "Man" }]} onChange={setWho} disabled={busy} />
      </div>
      <div className="controls">
        <button type="button" className="button" disabled={busy} onClick={() => onMake(language, who)}>Make it speak {languages[language].name}</button>
        {onOwn && <button type="button" className="button light" disabled={busy} onClick={onOwn}>Use my own voice</button>}
      </div>
      {own && <p className="aside">Your lips won&rsquo;t move to match, so it suits a video where you show things.</p>}
    </>
  );
}

export function LookChoice({ project, thumb, spoken, onChange }: { project: e.Project; thumb: string; spoken: Drawn; onChange: Change }) {
  const first = project.texts.find((t) => t.role === "caption"), text = first?.text.split(/\s+/).slice(0, 4).join(" ") || "Your words here", grade = project.clips[0]?.grade ?? "none";
  return (
    <>
      <fieldset className="mk-styles" data-kind="letters"><legend>Captions</legend>
        {e.letterings.map((l) => <label key={l}><input type="radio" name="mk-letters" checked={project.letters === l} onChange={() => onChange({ ...project, letters: l })} /><LetterPicture lettering={l} thumb={thumb} text={text} language={first?.language ?? spoken} play={0} /><span>{letters[l].name}</span></label>)}
      </fieldset>
      <fieldset className="mk-styles" data-kind="looks"><legend>Titles</legend>
        {e.looks.map((l) => <label key={l}><input type="radio" name="mk-look" checked={project.look === l} onChange={() => onChange({ ...project, look: l })} /><LookPicture look={l} thumb={thumb} /><span>{styles[l].name}</span></label>)}
      </fieldset>
      <fieldset className="mk-styles" data-kind="grades"><legend>Colour</legend>
        {e.grades.map((g) => <label key={g}><input type="radio" name="mk-grade" checked={grade === g} onChange={() => onChange({ ...project, clips: project.clips.map((c) => ({ ...c, grade: g })) })} /><GradePicture grade={g} thumb={thumb} /><span>{gradeNames[g]}</span></label>)}
      </fieldset>
    </>
  );
}

export function MusicChoice({ project, library, busy, onAdd, onChange }: { project: e.Project; library: Library; busy: boolean; onAdd: (file: File) => void; onChange: Change }) {
  const picker = useRef<HTMLInputElement>(null), music = project.sounds.find((s) => s.role === "music");
  return (
    <>
      {music ? (
        <>
          <p className="mk-song"><Icon name="music" /><span>{library.get(music.media)?.name ?? "Your music"}</span></p>
          <label className="mk-volume"><span>How loud</span><input type="range" min={0} max={1} step={0.02} value={music.volume} onChange={(event) => onChange(e.change(project, music.id, { volume: Number(event.target.value) }), "volume")} /></label>
          <div className="controls"><button type="button" className="tool" onClick={() => picker.current?.click()}>Choose another</button><button type="button" className="tool" onClick={() => onChange(e.remove(project, music.id))}><Icon name="bin" />Remove the music</button></div>
        </>
      ) : (
        <>
          <p className="aside">Add a song or a sound from your device. It plays quietly under the talking.</p>
          <div className="controls"><button type="button" className="button" disabled={busy} onClick={() => picker.current?.click()}><Icon name="add" />Add music</button></div>
        </>
      )}
      <p className="aside">Use only music you&rsquo;re allowed to use. Instagram and YouTube also have songs you can add there while posting.</p>
      <input ref={picker} type="file" accept="audio/*" hidden onChange={(event) => { const f = event.target.files?.[0]; if (f) onAdd(f); event.target.value = ""; }} />
    </>
  );
}

const ideas = ["Make it shorter", "Make it feel faster", "Make the start stronger"];
export function AskFor({ busy, said, onAsk }: { busy: boolean; said: { ask: string; say: string; did: string[] }[]; onAsk: (wish: string) => void }) {
  const [text, setText] = useState(""), last = said.at(-1);
  const go = (wish: string) => { if (wish.trim() && !busy) { setText(""); onAsk(wish.trim()); } };
  return (
    <form onSubmit={(event) => { event.preventDefault(); go(text); }}>
      {last && <div className="mk-said" role="status"><p dir="auto"><strong>{last.ask}</strong></p><p dir="auto">{last.say}</p></div>}
      <label className="field"><span>What should change?</span><span className="ring-box"><Ring /><textarea rows={2} maxLength={1000} dir="auto" value={text} placeholder="Say it in any language" onChange={(event) => setText(event.target.value)} /></span></label>
      <div className="mk-send"><Speak label="Speak" limit={60} onText={(heard) => setText((now) => (now ? `${now} ${heard}` : heard).slice(0, 1000))} /><button type="submit" className="button" disabled={busy || !text.trim()}>Change it</button></div>
      <div className="mk-ideas">{ideas.map((i) => <button key={i} type="button" className="tool" disabled={busy} onClick={() => go(i)}>{i}</button>)}</div>
    </form>
  );
}
