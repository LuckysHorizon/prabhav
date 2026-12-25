"use client";

import { useState } from "react";
import * as e from "../../lib/editor.ts";
import { languages, type Delivery, type Emotion } from "../../lib/types.ts";
import { Icon } from "../studio/icons.tsx";

/** Only the ways our voices really do differently. Joyful sounds the same as warm, so it isn't offered. */
const ways: [Emotion, string][] = [["warm", "Warm"], ["whisper", "Whisper"], ["cold", "Cold"], ["angry", "Angry"], ["shout", "Shout"], ["sad", "Sad"], ["afraid", "Afraid"], ["unsure", "Unsure"]];
const paces: [Delivery, string][] = [["held", "Slower"], ["open", "Natural"], ["rush", "Faster"]];
const plain = (emotion?: Emotion): Emotion => !emotion || emotion === "joyful" ? "warm" : emotion;
export const wayName = (t: e.Way, own = false) => {
  const pace = t.delivery && t.delivery !== "open" ? paces.find(([id]) => id === t.delivery)![1] : "", way = own ? "" : ways.find(([id]) => id === plain(t.emotion))![1];
  return way && pace ? `${way}, ${pace.toLowerCase()}` : way || pace || "Natural";
};
export type How = { text: string; emotion: Emotion; delivery: Delivery };

/** One spoken line: change its words, how it's said and how fast, and keep the take that sounds best. */
export function Direct({ line, busy, lost, onPerform, onHear, onTake, onLend }: {
  line: e.Sound; busy: boolean; /** True when it was said in a lent voice that isn't here any more. */ lost: boolean;
  onPerform: (how: How) => void; onHear: () => void; onTake: (n: number) => void; onLend: () => void;
}) {
  const own = Boolean(line.by?.own), takes = e.takesOf(line), now = e.takeNow(line);
  const [text, setText] = useState(line.said ?? ""), [emotion, setEmotion] = useState(plain(line.emotion)), [delivery, setDelivery] = useState<Delivery>(line.delivery ?? "open");
  const same = text.trim() === line.said && delivery === (line.delivery ?? "open") && (own || emotion === plain(line.emotion));
  const language = line.by?.language ?? e.scriptOf(line.said ?? "", "en-IN");
  return (
    <div role="group" className="ed-direct" aria-labelledby="direct-title">
      <div className="ed-direct-top"><h2 id="direct-title">Direct this line</h2><button type="button" className="tool" onClick={onHear}><Icon name="play" solid />Hear it</button></div>
      <label className="field"><span>Words</span><textarea rows={2} maxLength={300} lang={languages[language].html} value={text} onChange={(event) => setText(event.target.value)} /></label>
      {!own && (
        <fieldset className="ed-moods"><legend>Say it</legend>
          {ways.map(([id, name]) => <label key={id} data-emotion={id}><input type="radio" name="mood" checked={emotion === id} onChange={() => setEmotion(id)} /><span>{name}</span></label>)}
        </fieldset>
      )}
      <fieldset className="ed-script ed-pace"><legend>Pace</legend>
        {paces.map(([id, name]) => <label key={id}><input type="radio" name="pace" checked={delivery === id} onChange={() => setDelivery(id)} /><span>{name}</span></label>)}
      </fieldset>
      {own && !lost && <p className="aside">Your own voice takes its mood from the recording you gave. Here you can change its pace, or try another take.</p>}
      {lost ? <><p className="ed-note">This line is in your own voice, which is forgotten when the page closes. Lend it again to direct the line.</p><button type="button" className="button" onClick={onLend}><Icon name="mic" />Lend your voice</button></>
        : <button type="button" className="button" disabled={busy || !text.trim()} onClick={() => onPerform({ text: text.trim(), emotion, delivery })}>{busy ? "Performing it…" : same ? "Try another take" : "Perform it this way"}</button>}
      {takes.length > 1 && (
        <fieldset className="ed-takes"><legend>Takes</legend>
          {takes.map((t, i) => (
            <label key={t.media}><input type="radio" name="take" checked={i === now} onChange={() => onTake(i)} /><b>{i + 1}</b><span data-emotion={own ? undefined : plain(t.emotion)}>{wayName(t, own)}</span>{t.said !== line.said && <small lang={languages[language].html}>{t.said}</small>}</label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

/** Every line the voice says, so any of them can be opened without hunting on the timeline. */
export function Lines({ project, picked, onOpen }: { project: e.Project; picked: string; onOpen: (line: e.Sound) => void }) {
  const lines = e.linesOf(project);
  if (!lines.length) return null;
  return (
    <div role="group" className="ed-lines" aria-labelledby="lines-title">
      <h2 id="lines-title">Direct the lines</h2>
      <p className="aside">Open one to whisper it, slow it down or change its words. The rest stays as it is.</p>
      <ol>
        {lines.map((s) => (
          <li key={s.id}><button type="button" aria-pressed={picked === s.id} onClick={() => onOpen(s)}><span lang={languages[s.by?.language ?? e.scriptOf(s.said!, "en-IN")].html} data-emotion={s.by?.own ? undefined : plain(s.emotion)}>{s.said}</span><small>{wayName(s, s.by?.own)}</small></button></li>
        ))}
      </ol>
    </div>
  );
}
