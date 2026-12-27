"use client";

import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { applySteps, describe, name, type Answer, type Step } from "../../lib/agent.ts";
import * as e from "../../lib/editor.ts";
import { languages, type Language } from "../../lib/types.ts";
import { Icon } from "../studio/icons.tsx";
import { Speak } from "../studio/speak.tsx";
import { explain } from "../studio/stream.ts";
import { Tick } from "./tick.tsx";
import { Badge, crew, roleOf, roles, type CrewHandle, type Role } from "./crew.tsx";
import type { Library } from "./engine.ts";
import { caption, direct, hear, heardOf, json, narrate, revoice, speakerOf, send, spokenIn, tighten, type Ears, type Own, type Voice } from "./jobs.ts";
import type { Media } from "./media.ts";

type Row = { who?: Role; label: string; state: "wait" | "now" | "done" | "failed"; /** When it began, and the seconds it took. */ at?: number; took?: number };
type Turn = { ask: string; say: string; rows: Row[]; error?: string; before?: e.Project; after?: e.Project };
export type Desk = {
  project: () => e.Project; library: Library; ears: () => Ears; setEars: (e: Ears) => void; /** The visitor's own voice, once they have lent it and said it sounds right. */ own: () => Own | undefined; /** Who said this line, or null when that voice isn't here now. */ voiceOf: (s: e.Sound) => Voice | null; now: () => number; picked: () => string;
  /** The agents seen moving over the timeline as they work. */ crew: () => CrewHandle | null;
  commit: (p: e.Project, key?: string) => void; addMedia: (m: Media[]) => void;
};

/** How long a step is taking, then how long it took. Quick steps show nothing. The idea is the timer on Tool Call Card by affectUI (MIT). */
function Took({ row }: { row: Row }) {
  const [now, setNow] = useState(0), live = row.state === "now";
  useEffect(() => { if (!live) return; const tick = () => setNow(performance.now()), id = setInterval(tick, 250); tick(); return () => clearInterval(id); }, [live]);
  const gone = live ? Math.floor((now - (row.at ?? now)) / 1000) : row.took ?? 0;
  return <span className="ed-took" aria-hidden="true">{gone >= 1 && `${live ? gone : gone.toFixed(1)}s`}</span>;
}

/** Four things worth asking for next, given what the video already has: who does it, its short name and the request itself. */
export function ideasFor(project: e.Project): [Role, string, string][] {
  const captions = project.texts.find((t) => t.role === "caption");
  return [
    captions ? ["caption", `Captions in ${captions.language === "te-IN" ? "Hindi" : "Telugu"}`, `Translate the captions into ${captions.language === "te-IN" ? "Hindi" : "Telugu"}`] : ["caption", "Add captions", "Add captions in the language I speak"],
    ["cut", "Cut pauses and mistakes", "Take out the pauses and mistakes"],
    project.sounds.some((s) => s.ai) ? ["voice", "Whisper the first line", "Whisper the first line"] : ["voice", "New voice in Hindi", "Give it a Hindi voice"],
    project.look === "plain" ? ["look", "Make it a punchy reel", "Make it a punchy reel with a title"] : ["look", "Make it calmer", "Make it calmer"],
  ];
}

/** Ask for a change in your own words. Every step is shown, and all of it can be undone at once. */
export function Agent({ desk, tip, project, busy, run, onStop, asker }: { desk: Desk; /** Shown over the ideas. */ tip?: ReactNode; /** Lets the rest of the editor ask too. */ asker: Ref<(wish: string) => void>; project: e.Project; busy: boolean; onStop: () => void; run: (job: (signal: AbortSignal) => Promise<void>) => Promise<void> }) {
  const [text, setText] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const log = useRef<HTMLOListElement>(null), form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const box = log.current?.parentElement;
    if (!box || !turns.length) return;
    box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
    // On a phone the panel is put away while the crew works. It opens again at the latest answer.
    const back = new ResizeObserver(() => { box.scrollTop = box.scrollHeight; });
    back.observe(box);
    return () => back.disconnect();
  }, [turns]);

  // On a phone the panel is usually closed, so the crew starts from the bar under the timeline.
  const desk_ = () => form.current?.checkVisibility() ? form.current : document.querySelector(".ed-quick");

  function ask(words: string) {
    const wish = words.trim();
    if (!wish || busy) return;
    setText("");
    const n = turns.length, before = turns.slice(-3).filter((t) => t.say).map((t) => ({ ask: t.ask.slice(0, 1000), say: t.say.slice(0, 600) }));
    const show = (next: Partial<Turn>) => setTurns((all) => all.map((t, i) => i === n ? { ...t, ...next } : t));
    let rows: Row[] = [{ label: "Reading your timeline", state: "now", at: performance.now() }];
    const mark = (i: number, state: Row["state"]) => { rows = rows.map((r, k) => k === i ? { ...r, state, ...state === "now" ? { at: performance.now() } : { took: (performance.now() - (r.at ?? performance.now())) / 1000 } } : r); show({ rows }); };
    setTurns((all) => [...all, { ask: wish, say: "", rows }]);
    run(async (signal) => {
      const start = desk.project(), key = `drag-agent${Date.now()}`, crew = desk.crew();
      const make = (next: e.Project) => crew ? crew.change(next, () => desk.commit(next, key)) : desk.commit(next, key);
      crew?.gather(desk_());
      try {
        const names = Object.fromEntries([...desk.library.values()].map((m) => [m.id, m.name]));
        const plan = (listened: boolean) => {
          const heard = heardOf(desk.ears());
          return send<Answer>("/api/edit", json({ ask: wish, before, listened, project: describe(start, names, heard, e.speech(start, heard), desk.now(), desk.picked()) }, signal));
        };
        const listen = async () => desk.setEars(await hear(desk.project(), desk.library, desk.ears(), signal));
        let reply = await plan(false);
        if (reply.steps.some((s) => s.do === "listen")) {
          rows = [{ label: "Listening to the video", state: "now", at: performance.now() }];
          show({ rows });
          crew?.begin("voice", "Listening");
          await listen();
          crew?.gather(desk_());
          rows = [{ label: "Listened to the video", state: "done", took: (performance.now() - (rows[0].at ?? 0)) / 1000 }, { label: "Choosing the edits", state: "now", at: performance.now() }];
          show({ rows });
          reply = await plan(true);
        }
        const steps = reply.steps.filter((s) => s.do !== "listen"), quick = steps.filter((s) => !["pauses", "captions", "voice", "direct", "narrate"].includes(s.do));
        // The times belong to the timeline as it was, so new speech goes in first and long pauses come out before a new voice is fitted.
        const slow = [...steps.filter((s) => s.do === "pauses"), ...steps.filter((s) => s.do === "voice"), ...steps.filter((s) => s.do === "direct"), ...steps.filter((s) => s.do === "captions")];
        const order: Step[] = [...steps.filter((s) => s.do === "narrate"), ...quick, ...slow];
        rows = order.map((s) => ({ who: roleOf(s.do), label: name(s), state: "wait" }));
        crew?.cast(order.map((s) => roleOf(s.do)));
        show({ rows });
        const heard = spokenIn(start, desk.ears()), script = (heard && heard in languages ? heard : "en-IN") as Language;
        let applied = false;
        for (let i = 0; i < order.length; i++) {
          const s = order[i];
          mark(i, "now");
          if (!quick.includes(s)) crew?.begin(roleOf(s.do), { pauses: "Finding the pauses", captions: "Writing captions", voice: "Recording the voice", direct: "Performing it again", narrate: "Recording" }[s.do as string] ?? "");
          if (quick.includes(s)) {
            if (!applied) {
              const rooms = Object.fromEntries([...desk.library.values()].filter((m) => m.seconds).map((m) => [m.id, m.seconds]));
              await make(applySteps(desk.project(), quick, script, rooms));
              applied = true;
            }
          } else {
            if (s.do !== "narrate" && s.do !== "direct") await listen();
            const p = desk.project();
            if (s.do === "pauses") await make(tighten(p, desk.ears()));
            if (s.do === "captions") await make(await caption(s.latin === undefined ? p : { ...p, latin: s.latin || undefined }, desk.ears(), s.other ?? s.language, signal));
            if (s.do === "direct") {
              const lines = e.linesOf(p).filter((l) => s.id === "all" || l.id === s.id), how = { emotion: s.emotion, delivery: s.pace, text: s.id === "all" ? undefined : s.text };
              if (!lines.length) throw new Error("There's no AI voice line to direct yet. Give the video a new voice first.");
              const who = lines.map((l) => { const as = desk.voiceOf(l); if (!as) throw new Error("Lend your voice again, in Voice, to direct these lines."); if (as.own && s.emotion && !s.pace && !how.text) throw new Error("Your own voice takes its mood from the recording you gave, so only its pace can be directed."); return as; });
              // Recorded three at a time. Then each is put in its place from what was just recorded.
              for (let k = 0; k < lines.length; k += 3) await Promise.all(lines.slice(k, k + 3).map((l, j) => direct(p, l.id, how, who[k + j], signal)));
              for (let k = 0; k < lines.length; k++) { const made = await direct(desk.project(), lines[k].id, how, who[k], signal); signal.throwIfAborted(); desk.addMedia(made.media); desk.commit(made.project, key); }
            }
            if (s.do === "voice" || s.do === "narrate") {
              const voice = { language: s.language ?? (s.text ? e.scriptOf(s.text, script) : script), speaker: s.speaker ?? desk.own()?.speaker ?? speakerOf(p, desk.library, desk.ears()), own: s.speaker ? undefined : desk.own() };
              const made = s.do === "voice" ? await revoice(p, desk.ears(), voice, signal) : s.text ? await narrate(p, s.text, s.from ?? 0, voice, s.emotion ?? "warm", signal) : null;
              if (made) { signal.throwIfAborted(); desk.addMedia(made.media); await make(made.project); }
            }
          }
          signal.throwIfAborted();
          mark(i, "done");
        }
        show({ say: reply.say, before: start, after: desk.project() });
      } catch (error) {
        rows = rows.map((r): Row => r.state === "now" ? { ...r, state: "failed" } : r).filter((r) => r.state !== "wait");
        const after = desk.project();
        show({ rows, error: signal.aborted ? "Stopped." : explain(error), ...after !== start ? { before: start, after } : {} });
      } finally { crew?.leave(desk_()); }
    });
  }

  useImperativeHandle(asker, () => ask);
  const empty = !project.clips.length, last = turns.at(-1), ideas = ideasFor(project);
  const chips = <ul className="ed-ideas" aria-label="Ideas" data-small={turns.length > 0 || undefined}>{ideas.map(([who, short, wish]) => <li key={who}><button type="button" onClick={() => { if (empty) { setText(wish); form.current?.querySelector("textarea")?.focus(); } else ask(wish); }}><Badge who={who} />{short}</button></li>)}</ul>;
  return (
    <div className="ed-agent">
      <div className="ed-log">
        {!turns.length && <div className="ed-hello"><h2>What should we change?</h2>{tip || <p className="aside">Ask in any language. Your crew makes the edits in front of you, and you can undo them all.</p>}{chips}</div>}
        <ol ref={log} aria-live="polite">
          {turns.map((t, i) => (
            <li key={i}>
              <p className="ed-ask" dir="auto">{t.ask}</p>
              {t.rows.length > 0 && (
                <ul className="ed-steps">
                  {t.rows.map((r, k) => (
                    <li key={k} data-state={r.state}>
                      {r.who ? <Badge who={r.who} /> : <span className="ed-all" aria-hidden="true">{roles.map((who) => <i key={who} data-by={who} />)}</span>}
                      <span>{r.who && <b>{crew[r.who].name}</b>}<span className={r.state === "now" ? "ed-shimmer" : undefined}>{r.label}</span>{r.state === "failed" && <span className="hidden"> (didn&rsquo;t finish)</span>}</span>
                      <Took row={r} />
                      {r.state === "done" ? <Tick /> : r.state === "failed" ? <Icon name="close" /> : r.state === "now" ? <i className="ed-spin" aria-hidden="true" /> : null}
                    </li>
                  ))}
                </ul>
              )}
              {t.say && <p dir="auto">{t.say}</p>}
              {t.error && <p className="problem">{t.error}</p>}
              {t.before && t.after === project && t.before !== t.after && <button type="button" className="tool" onClick={() => desk.commit(t.before!)}><Icon name="undo" />Undo all of this</button>}
            </li>
          ))}
        </ol>
      </div>
      {!busy && last && (last.say || last.error) && chips}
      <form ref={form} data-busy={busy || undefined} onSubmit={(event) => { event.preventDefault(); ask(text); }}>
        <textarea rows={2} maxLength={1000} value={text} aria-label="What should change?" placeholder={project.clips.length ? "Cut the part where I repeat myself" : "Add a video first, then ask here"} onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); ask(text); } }} />
        <div className="ed-send"><Speak label="Speak" limit={60} onText={(said) => setText((now) => (now ? `${now} ${said}` : said).slice(0, 1000))} />{busy ? <button type="button" className="button light" onClick={onStop}><Icon name="stop" solid />Stop</button> : <button type="submit" className="button" disabled={empty || !text.trim()}>Edit</button>}</div>
      </form>
    </div>
  );
}
