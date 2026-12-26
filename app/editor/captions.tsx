"use client";

import { useEffect, useRef, useState } from "react";
import { SaveFace, useSaved } from "./tick.tsx";
import { lengthOf, toSrt } from "../../lib/captions.ts";
import * as e from "../../lib/editor.ts";
import { wordsFor } from "../../lib/templates.ts";
import { captionOnly, languages, leftward, type CaptionOnly, type Drawn, type Language } from "../../lib/types.ts";
import { chosen, fontsFor } from "../looks/fonts.ts";
import { fontOf, letters } from "../looks/letters.ts";
import type { Line } from "../looks/looks.ts";
import { splitNames } from "../../lib/revoice.ts";
import { Icon } from "../studio/icons.tsx";
import { Speak } from "../studio/speak.tsx";
import type { Voice } from "./jobs.ts";
import { captionTongues, Pick } from "../pick.tsx";
import { Performer, Section, Switch, Tongues } from "./panels.tsx";

/** What's typed in the captions panel. Kept by the editor, so it's still there after looking at another tab. */
export type Draft = { way: "voice" | "script"; idea: string; script: string; aloud: boolean; look: boolean; tongue: Language | CaptionOnly | ""; /** What was really said, when the script was spoken and tidied. */ said?: { tidy: string; heard: string } };
export const blankDraft: Draft = { way: "voice", idea: "", script: "", aloud: true, look: false, tongue: "" };

const examples: Partial<Record<Drawn, string>> = { "ur-IN": "آپ کی بات سب تک پہنچے", "mni-IN": "ꯅꯍꯥꯛꯀꯤ ꯋꯥꯍꯩꯁꯤꯡ", "sat-IN": "ᱟᱢᱟᱜ ᱠᱟᱛᱷᱟ", "te-IN": "మీ మాట అందరికీ చేరాలి", "hi-IN": "आपकी बात सब तक पहुँचे", "en-IN": "Your words, heard by everyone" };
const chat: Record<Language, string> = {
  "te-IN": "okkasari randi", "hi-IN": "ek baar aao", "ta-IN": "oru thadavai vaanga", "bn-IN": "ekbar eshe dekhun", "mr-IN": "ekda ya", "gu-IN": "ek vaar aavo", "kn-IN": "omme banni", "ml-IN": "oru thavana varoo", "pa-IN": "ik vaar aao", "od-IN": "thare aasantu", "en-IN": "come once",
};
const loop = 2.6;

/** One style, drawn by the same code that draws the video. It plays once when pointed at or chosen. */
function LetterPicture({ lettering, font, thumb, text, language, play }: { lettering: e.Lettering; font?: e.Font; thumb: string; text: string; language: Drawn; play: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let frame = 0, gone = false;
    const words = text.split(/\s+/).map((t, i, all) => ({ text: t, start: (i / all.length) * 2, end: ((i + 1) / all.length) * 2 }));
    const line: Line = { text, language, font, role: "caption", words, now: 0, length: 9 };
    (async () => {
      const picture = new Image();
      await Promise.all([thumb ? new Promise<void>((done) => { picture.onload = picture.onerror = () => done(); picture.src = thumb; }) : null, document.fonts.load(fontOf(lettering, language, font), text)]);
      const c = canvas.current, p = c?.getContext("2d");
      if (gone || !c || !p) return;
      // The band of a tall video where captions sit.
      const [w, h, top, high] = [1080, 1920, 1100, 560];
      const draw = (now: number) => {
        p.setTransform(c.width / w, 0, 0, c.width / w, 0, 0);
        const g = p.createLinearGradient(0, 0, w, high);
        g.addColorStop(0, "#5c66ad"); g.addColorStop(0.6, "#b57f7c"); g.addColorStop(1, "#4a3658");
        p.fillStyle = g; p.fillRect(0, 0, w, high);
        if (picture.naturalWidth) { const s = Math.max(w / picture.naturalWidth, high / picture.naturalHeight), y = (high - picture.naturalHeight * s) * 0.35; p.drawImage(picture, (w - picture.naturalWidth * s) / 2, y, picture.naturalWidth * s, picture.naturalHeight * s); }
        p.save(); p.direction = leftward(language) ? "rtl" : "ltr"; p.translate(0, -top); letters[lettering].draw(p, w, h, { ...line, now }); p.restore();
      };
      draw(words[Math.floor(words.length / 2)].start + 0.4);
      if (!play || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const begin = performance.now();
      const tick = () => { const now = (performance.now() - begin) / 1000; if (now > loop) { draw(words[Math.floor(words.length / 2)].start + 0.4); return; } draw(now); frame = requestAnimationFrame(tick); };
      frame = requestAnimationFrame(tick);
    })();
    return () => { gone = true; cancelAnimationFrame(frame); };
  }, [lettering, font, thumb, text, language, play]);
  return <canvas ref={canvas} width={432} height={224} aria-hidden="true" />;
}

function Letters({ project, thumb, language, onChange }: { project: e.Project; thumb: string; language: Drawn; onChange: (next: e.Project) => void }) {
  const [playing, setPlaying] = useState({ id: "", n: 0 }), start = (id: string) => setPlaying((p) => ({ id, n: p.n + 1 }));
  const first = project.texts.find((t) => t.role === "caption"), known = first?.language ?? language;
  const text = first?.text ?? examples[known] ?? examples["en-IN"]!, script = first ? known : e.drawnOf(text, known);
  return (
    <fieldset className="ed-letters"><legend>Caption style</legend>
      {e.letterings.map((id) => (
        <label key={id} onPointerEnter={(event) => { if (event.pointerType === "mouse") start(id); }}>
          <input type="radio" name="letters" checked={project.letters === id} onChange={() => { start(id); onChange({ ...project, letters: id }); }} />
          <LetterPicture lettering={id} font={project.font} thumb={thumb} text={text} language={script} play={playing.id === id ? playing.n : 0} />
          <strong>{letters[id].name}</strong>
        </label>
      ))}
      {project.letters && <p className="aside ed-about">{letters[project.letters].note}</p>}
      <label className="tick"><input type="radio" name="letters" checked={!project.letters} onChange={() => onChange({ ...project, letters: undefined })} /><span>Match the video&rsquo;s look</span></label>
    </fieldset>
  );
}

/** Each typeface writes its own name, in the language on the timeline, so people choose by eye. */
function Fonts({ project, language, onChange }: { project: e.Project; language: Drawn; onChange: (next: e.Project) => void }) {
  const first = project.texts.find((t) => t.role === "caption"), known = first?.language ?? language;
  const script = first ? known : e.drawnOf(examples[known] ?? examples["en-IN"]!, known), all = fontsFor(script), word = Object.values(languages).find((l) => l.html === languages[script as Language]?.html)?.own;
  return (
    <fieldset className="ed-fonts"><legend>Font</legend>
      <label><input type="radio" name="font" checked={!project.font || !all.some((f) => f.id === project.font)} onChange={() => onChange({ ...project, font: undefined })} /><span>The style&rsquo;s own</span></label>
      {all.map(({ id, name }) => {
        const face = chosen(id, script)!;
        return <label key={id}><input type="radio" name="font" checked={project.font === id} onChange={() => onChange({ ...project, font: id })} /><span>{name}</span>{word && script !== "en-IN" ? <b lang={languages[script as Language].html} style={{ fontFamily: face.family, fontWeight: face.weight }}>{word}</b> : <b style={{ fontFamily: face.family, fontWeight: face.weight }}>Aa</b>}</label>;
      })}
      <p className="aside">Free, open-source typefaces. Your captions and titles both use the one you pick.</p>
    </fieldset>
  );
}

/** Whole audiences understand a language but can't read its script, so the letters are a separate choice. */
function Script({ project, language, onChange }: { project: e.Project; language: Language | CaptionOnly | ""; onChange: (next: e.Project) => void }) {
  if (language === "en-IN" || language in captionOnly) return null;
  const tongue = language as Language | "";
  const own = tongue ? languages[tongue].own : "Its own";
  return (
    <div className="ed-script">
      <Pick label="Caption letters" value={project.latin ? "latin" : "own"} options={[{ value: "own", name: own, lang: tongue ? languages[tongue].html : undefined }, { value: "latin", name: "English letters" }]} onChange={(way) => onChange({ ...project, latin: way === "latin" || undefined })} />
      {project.latin && <p className="aside">The way people type in a chat, like &ldquo;{chat[tongue || "hi-IN"]}&rdquo;.</p>}
    </div>
  );
}

/** Every caption in one list, to read through and correct. The video follows along. */
function Fix({ project, onChange, onSeek }: { project: e.Project; onChange: (next: e.Project, key?: string) => void; onSeek: (at: number) => void }) {
  const rows = project.texts.filter((t) => t.role === "caption").sort((a, b) => a.start - b.start);
  const [saved, mark] = useSaved();
  if (!rows.length) return null;
  const save = () => {
    const url = URL.createObjectURL(new Blob([toSrt(rows.map((t) => ({ from: t.start, to: t.start + t.length, text: t.text })))], { type: "application/x-subrip" })), link = Object.assign(document.createElement("a"), { href: url, download: "captions.srt" });
    link.click();
    mark();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  return (
    <Section name={`Read and fix ${rows.length === 1 ? "1 caption" : `${rows.length} captions`}`} later>
      <ol className="ed-fix">
        {rows.map((t) => {
          const at = `${Math.floor(t.start / 60)}:${String(Math.floor(t.start % 60)).padStart(2, "0")}`, fast = lengthOf(t.text) / t.length > 22, seen = t.start + Math.min(t.length / 2, 0.6); // Past its entrance, so it can be read.
          return (
            <li key={t.id}>
              <button type="button" aria-label={`Go to ${at}`} onClick={() => onSeek(seen)}>{at}</button>
              <textarea rows={1} value={t.text} dir="auto" lang={t.language} maxLength={300} aria-label={`Caption at ${at}`} aria-describedby={fast ? `${t.id}-fast` : undefined} onFocus={() => onSeek(seen)}
                onChange={(event) => { const text = event.target.value.replace(/\n/g, " "); onChange(e.change(project, t.id, { text, language: e.drawnOf(text, t.language) }), `${t.id}text`); }} />
              {fast && <small id={`${t.id}-fast`}>Too fast to read. Shorten it.</small>}
            </li>
          );
        })}
      </ol>
      <button type="button" className="button light" onClick={save}><SaveFace saved={saved}>Download subtitles (.srt)</SaveFace></button>
    </Section>
  );
}

export function Captions({ project, silent, draft, voice, thumb, onDraft, onVoice, onSample, onSeek, onChange, onHear, onWrite, onUse, onAdd }: {
  project: e.Project; silent: boolean; draft: Draft; voice: Voice & { voice: string }; thumb: string;
  onDraft: (next: Partial<Draft>) => void; onVoice: (language: Language, speaker: "man" | "woman", voice?: string) => void; onChange: (next: e.Project, key?: string) => void;
  /** Plays one of the voices. */ onSample: (language: Language, speaker: "man" | "woman", voice: string) => Promise<void>;
  onSeek: (at: number) => void; onHear: () => void; onWrite: () => void; onUse: () => void; onAdd: (role: "title" | "caption") => void;
}) {
  const none = !project.clips.length, words = draft.script.split(/\s+/).filter(Boolean).length, long = e.mainLength(project);
  const reading = Math.round(words / (wordsFor(60, voice.language) / 60)), done = project.texts.some((t) => t.role === "caption");
  const style = <><Letters project={project} thumb={thumb} language={draft.way === "script" ? voice.language : draft.tongue in captionOnly ? captionOnly[draft.tongue as CaptionOnly].drawn : (draft.tongue as Language) || "te-IN"} onChange={onChange} /><Fonts project={project} language={draft.way === "script" ? voice.language : draft.tongue in captionOnly ? captionOnly[draft.tongue as CaptionOnly].drawn : (draft.tongue as Language) || "te-IN"} onChange={onChange} /></>;
  const byHand = <div className="ed-rows"><button type="button" onClick={() => onAdd("title")}><Icon name="title" />Add a title</button><button type="button" onClick={() => onAdd("caption")}><Icon name="caption" />Type a caption</button></div>;
  return (
    <>
      <Switch label="Where do the words come from?" name="way" value={draft.way} onChange={(way) => onDraft({ way })} options={[{ value: "voice", name: "The video", icon: "mic", note: "Sarvam listens and writes down what is said." }, { value: "script", name: "A script", icon: "words", note: "For a silent video. Paste your words, or have them written." }]} />
      <Fix project={project} onChange={onChange} onSeek={onSeek} />
      {draft.way === "voice" ? (
        <>
          {silent && !none && <p className="ed-note">This video has no sound. Choose &ldquo;A script&rdquo; to give it words and a voice.</p>}
          {style}
          <Pick label="Language" hint="Caption language" value={draft.tongue} options={captionTongues} onChange={(tongue) => onDraft({ tongue })} />
          <Script project={project} language={draft.tongue} onChange={onChange} />
          <Section name="Names to spell right" later={!project.names}><label className="field"><span className="hidden">Names to spell right</span><input value={project.names ?? ""} maxLength={600} placeholder="Prabhav, Sarvam" onChange={(event) => onChange({ ...project, names: event.target.value }, "names")} /></label></Section>
          {byHand}
          <div className="ed-foot"><button type="button" className="button" disabled={none || silent} onClick={onHear}>{done ? "Generate again" : "Generate captions"}</button><p className="aside">Only the sound is sent, never the picture.</p></div>
        </>
      ) : (
        <>
          <Tongues label="Language" value={voice.language} onChange={(l) => onVoice(l || "te-IN", voice.speaker)} />
          <label className="field"><span>Script</span><textarea rows={5} maxLength={4000} value={draft.script} placeholder="Paste or type it here, one sentence on a line"
            onChange={(event) => { const script = event.target.value; onDraft({ script }); const spoken = e.scriptOf(script, voice.language); if (script.trim() && !draft.script.trim() && spoken !== voice.language) onVoice(spoken, voice.speaker); }} /></label>
          <div className="ed-spoken">
            <Speak label="Speak your script" script names={splitNames(project.names ?? "")} onText={(text, heard) => {
              const before = draft.script.trim(), script = [before, text].filter(Boolean).join("\n").slice(0, 4000), spoken = e.scriptOf(text, voice.language);
              onDraft({ script, said: heard.replace(/\s+/g, " ") === text.replace(/\s+/g, " ") ? undefined : { tidy: script, heard: [before, heard].filter(Boolean).join("\n").slice(0, 4000) } });
              if (!before && spoken !== voice.language) onVoice(spoken, voice.speaker);
            }} />
            {draft.said && draft.script === draft.said.tidy ? <p className="aside">Tidied up for you. <button type="button" className="ed-link" onClick={() => onDraft({ script: draft.said!.heard, said: undefined })}>Use my exact words</button></p>
              : !draft.script.trim() && <p className="aside">Just talk. &ldquo;Um&rdquo;s, repeats and corrections are left out.</p>}
          </div>
          <details className="ed-help"><summary><Icon name="look" />Have Sarvam write it</summary>
            <label className="field"><span>What should it say?</span><textarea rows={3} maxLength={800} value={draft.idea} onChange={(event) => onDraft({ idea: event.target.value })} placeholder="A monsoon walk through Araku valley. Calm, and a little funny at the end." /></label>
            <label className="tick"><input type="checkbox" checked={draft.look} onChange={(event) => onDraft({ look: event.target.checked })} /><span>Let Sarvam look at nine small pictures from the video</span></label>
            <button type="button" className="button light" disabled={none || draft.idea.trim().length < 4} onClick={onWrite}>Write a script</button>
          </details>
          {words > 0 && long > 0 && <p className="aside">Check names and facts before you use it. About {reading} {reading === 1 ? "second" : "seconds"} to read. Your video is {Math.round(long)}.{reading > long * 1.25 && " Shorten it, or the voice will run past the end."}</p>}
          <label className="tick"><input type="checkbox" checked={draft.aloud} onChange={(event) => onDraft({ aloud: event.target.checked })} /><span>{voice.own ? "Read it aloud in your voice" : "Read it aloud in an AI voice"}</span></label>
          {draft.aloud && !voice.own && <Performer voice={voice} onVoice={(speaker, id) => onVoice(voice.language, speaker, id)} onHear={(id) => onSample(voice.language, voice.speaker, id)} />}
          {style}
          <Script project={project} language={voice.language} onChange={onChange} />
          {byHand}
          <div className="ed-foot"><button type="button" className="button" disabled={none || !words} onClick={onUse}>{draft.aloud ? "Add voice and captions" : "Add captions"}</button>{draft.aloud && !silent && !none && <p className="aside">The video&rsquo;s own sound is turned down for the voice.</p>}</div>
        </>
      )}
    </>
  );
}
