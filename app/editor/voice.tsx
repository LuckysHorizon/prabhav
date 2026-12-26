"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import * as e from "../../lib/editor.ts";
import { languageCodes, languages, type Language } from "../../lib/types.ts";
import { Icon } from "../studio/icons.tsx";
import { quiet } from "../studio/record.ts";
import type { Part, Voice } from "./jobs.ts";
import { Confirm, Lend, type Mine } from "./own.tsx";
import { Performer, Switch } from "./panels.tsx";

export const tongueName = (t: e.Tongue) => t === "own" ? "Original" : languages[t].name;

/** Whose voice the video speaks in, and in which languages. */
export function VoicePanel({ project, silent, scripted, voice, own, mine, onOwn, onMine, onVoice, onFind, clipOf, hear, onMake, onShow, onExport, onSample, children }: {
  /** What else the panel holds, above its main button. */ children?: ReactNode; /** Plays one of the stock voices. */ onSample: (voice: string) => Promise<void>;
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
      <Switch label="Whose voice should it speak in?" name="whose" value={own ? "own" : "ai"} onChange={(whose) => { quiet(); onOwn(whose === "own"); }} options={[{ value: "own", name: "Your voice", icon: "mic", note: "Copied with your permission, then it speaks any of 11 languages." }, { value: "ai", name: "AI voice", icon: "sound", note: "Performed by a stock voice. Listen before you choose." }]} />

      {own && !mine && (
        <div className="ed-lend">
          <i className="ed-bars" aria-hidden="true">{[5, 9, 14, 8, 17, 22, 13, 19, 26, 16, 11, 20, 14, 23, 17, 9, 15, 21, 12, 7, 13, 8, 5].map((h, i) => <b key={i} style={{ height: h }} />)}</i>
          <h2>Speak every language as yourself</h2>
          <p>It takes about 10 seconds of your voice. You hear the copy before it&rsquo;s used.</p>
          <button type="button" className="button" disabled={none || silent} onClick={async () => {
            setNote("");
            const parts = await onFind();
            if (parts?.length) setLending({ parts });
            else if (parts) setNote("There isn't enough clear talking in this video. Read a sample instead.");
          }}><Icon name="film" />Copy from this video</button>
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

      {!own && <Performer voice={voice} onVoice={onVoice} onHear={onSample} />}

      {ready && (
        <>
          <fieldset className="ed-tongues"><legend>Languages to speak</legend>
            {languageCodes.map((l) => (
              <label key={l}><input type="checkbox" checked={picked.includes(l)} onChange={(event) => setPicked((p) => event.target.checked ? [...p, l] : p.filter((x) => x !== l))} />
                <span lang={languages[l].html}>{l === "en-IN" ? "English" : languages[l].own}</span>{l !== "en-IN" && <span className="hidden">, {languages[l].name}</span>}</label>
            ))}
          </fieldset>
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
      {children}
      {ready && (
        <div className="ed-foot">
          <button type="button" className="button" disabled={none || !picked.length || (silent && !scripted)} onClick={() => onMake(languageCodes.filter((l) => picked.includes(l)))}>{picked.length > 1 ? `Make ${picked.length} versions` : "Replace the voice"}</button>
          <p className="aside">{silent && !none ? scripted ? "Reads your script in each language, with captions." : "This video has no sound. Add a script in Captions first." : "Says every sentence again at the same moment, with new captions."}</p>
        </div>
      )}
    </>
  );
}
