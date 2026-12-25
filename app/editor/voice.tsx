"use client";

import { useEffect, useRef, useState } from "react";
import * as e from "../../lib/editor.ts";
import { languageCodes, languages, type Language } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";
import { Icon } from "../studio/icons.tsx";
import { quiet } from "../studio/record.ts";
import type { Part, Voice } from "./jobs.ts";
import { Confirm, Lend, type Mine } from "./own.tsx";
import { Choose } from "./panels.tsx";

export const tongueName = (t: e.Tongue) => t === "own" ? "Original" : languages[t].name;

/** Whose voice the video speaks in, and in which languages. */
export function VoicePanel({ project, silent, scripted, voice, own, mine, onOwn, onMine, onVoice, onFind, clipOf, hear, onMake, onShow, onExport }: {
  project: e.Project; silent: boolean; /** True when a script stands ready for a video nobody speaks in. */ scripted: boolean; voice: Voice & { voice: string }; own: boolean; mine: Mine | null;
  onOwn: (own: boolean) => void; onMine: (mine: Mine | null) => void; onVoice: (speaker: "man" | "woman", voice?: string) => void;
  onFind: () => Promise<Part[] | undefined>; clipOf: (part: Part) => Promise<Blob>; hear: (language: Language) => Promise<Blob>;
  onMake: (list: Language[]) => void; onShow: (tongue: e.Tongue) => void; onExport: (list: e.Tongue[]) => void;
}) {
  const [lending, setLending] = useState<{ parts: Part[] | null } | null>(null), [picked, setPicked] = useState<Language[]>([voice.language]), [note, setNote] = useState("");
  const none = !project.clips.length, now = e.tongueOf(project), list = languageCodes.filter((l) => l === now || project.versions?.[l]), ready = own ? Boolean(mine?.sure) : true;
  const fresh = (["own", ...list] as e.Tongue[]).filter((t) => e.versionFits(project, t));
  const dialog = useRef<HTMLDialogElement>(null), unsure = Boolean(mine && !mine.sure), open = own && Boolean(lending);
  const close = () => { quiet(); setLending(null); };
  useEffect(() => { const d = dialog.current; if (open && !d?.open) d?.showModal(); else if (!open && d?.open) d.close(); }, [open]);
  return (
    <>
      <fieldset className="ed-ways"><legend>Whose voice should it speak in?</legend>
        <label><input type="radio" name="whose" checked={own} onChange={() => { quiet(); onOwn(true); }} /><Icon name="mic" /><strong>Your own</strong><span>Copied with your permission</span></label>
        <label><input type="radio" name="whose" checked={!own} onChange={() => { quiet(); onOwn(false); }} /><Icon name="sound" /><strong>An AI voice</strong><span>Performed by a stock voice</span></label>
      </fieldset>

      {own && !mine && (
        <div className="ed-lend">
          <h2>Speak every language in your own voice</h2>
          <p>Give us about 10 seconds of it. You&rsquo;ll hear the copy before it&rsquo;s used.</p>
          <button type="button" className="button" disabled={none || silent} onClick={async () => {
            setNote("");
            const parts = await onFind();
            if (parts?.length) setLending({ parts });
            else if (parts) setNote("There isn't enough clear talking in this video. Read a sample instead.");
          }}><Icon name="film" />Copy it from this video</button>
          <button type="button" className="button light" onClick={() => setLending({ parts: null })}><Icon name="mic" />Read a sample</button>
          {(note || (silent && !none)) && <p className="ed-note" role="status">{note || "This video has no sound, so read a sample."}</p>}
        </div>
      )}
      <dialog ref={dialog} className="ed-voice" aria-labelledby="lend-title" onClose={close}>
        {open && !mine && lending && <Lend key={lending.parts ? "film" : "sample"} parts={lending.parts} clipOf={clipOf} onSample={() => setLending({ parts: null })} onClose={close} onReady={(next) => { quiet(); onMine(next); }} />}
        {open && mine && unsure && <Confirm mine={mine} hear={hear} onSure={() => { close(); onMine({ ...mine, sure: true }); }} onAgain={() => onMine(null)} onSpeaker={(speaker) => onMine({ ...mine, speaker })} />}
      </dialog>
      {own && mine && unsure && (
        <div className="ed-lend"><h2>Listen to your copied voice</h2><p>It&rsquo;s used once you say it sounds like you.</p>
          <button type="button" className="button" onClick={() => setLending({ parts: null })}><Icon name="play" solid />Listen</button><button type="button" className="tool" onClick={() => onMine(null)}>Remove it</button></div>
      )}
      {own && mine?.sure && <p className="ed-mine"><Icon name="done" /><span>Your voice is ready</span><button type="button" className="tool" onClick={() => onMine(null)}>Remove it</button></p>}

      {!own && (
        <div className="ed-pair">
          <Choose label="Voice of" value={voice.speaker} options={[["woman", "A woman"], ["man", "A man"]]} onChange={(v) => onVoice(v)} />
          <Choose label="Performed by" value={voice.voice} options={voices[voice.language][voice.speaker].map((v): [string, string] => [v.id, v.name])} onChange={(id) => onVoice(voice.speaker, id)} />
        </div>
      )}

      {ready && (
        <>
          <fieldset className="ed-tongues"><legend>Languages to speak</legend>
            {languageCodes.map((l) => (
              <label key={l}><input type="checkbox" checked={picked.includes(l)} onChange={(event) => setPicked((p) => event.target.checked ? [...p, l] : p.filter((x) => x !== l))} />
                <span lang={languages[l].html}>{l === "en-IN" ? "English" : languages[l].own}</span>{l !== "en-IN" && <span className="hidden">, {languages[l].name}</span>}</label>
            ))}
          </fieldset>
          <button type="button" className="button" disabled={none || !picked.length || (silent && !scripted)} onClick={() => onMake(languageCodes.filter((l) => picked.includes(l)))}>{picked.length > 1 ? `Make ${picked.length} versions` : "Replace the voice"}</button>
          <p className="aside">{silent && !none ? scripted ? "Reads your script in each language, with captions." : "This video has no sound. Add a script in Captions first." : "Says every sentence again, at the moment it was first said. Your captions change with it."}</p>
        </>
      )}

      {list.length > 0 && (
        <fieldset className="ed-versions"><legend>Versions</legend>
          {(["own", ...list] as e.Tongue[]).map((t) => {
            const fits = e.versionFits(project, t);
            return <label key={t}><input type="radio" name="version" checked={now === t} disabled={!fits} onChange={() => onShow(t)} /><span>{tongueName(t)}{!fits && <small>You changed the cut. Make it again.</small>}</span></label>;
          })}
          {fresh.length > 2 && <button type="button" className="button light" onClick={() => onExport(fresh.filter((t) => t !== "own"))}>Export {fresh.length - 1} languages</button>}
        </fieldset>
      )}
    </>
  );
}
