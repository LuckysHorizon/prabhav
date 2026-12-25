"use client";

import { useEffect, useRef, useState } from "react";
import { applySteps, describe, name, type Answer, type Step } from "../../lib/agent.ts";
import * as e from "../../lib/editor.ts";
import { languages, type Language } from "../../lib/types.ts";
import { Icon } from "../studio/icons.tsx";
import { Speak } from "../studio/speak.tsx";
import { explain } from "../studio/stream.ts";
import type { Library } from "./engine.ts";
import { caption, direct, hear, heardOf, json, narrate, revoice, speakerOf, send, spokenIn, tighten, type Ears, type Own, type Voice } from "./jobs.ts";
import type { Media } from "./media.ts";

type Row = { label: string; state: "wait" | "now" | "done" | "failed" };
type Turn = { ask: string; say: string; rows: Row[]; error?: string; before?: e.Project; after?: e.Project };
export type Desk = {
  project: () => e.Project; library: Library; ears: () => Ears; setEars: (e: Ears) => void; /** The visitor's own voice, once they have lent it and said it sounds right. */ own: () => Own | undefined; /** Who said this line, or null when that voice isn't here now. */ voiceOf: (s: e.Sound) => Voice | null; now: () => number; picked: () => string;
  commit: (p: e.Project, key?: string) => void; addMedia: (m: Media[]) => void;
};

/** Ask for a change in your own words. Every step is shown, and all of it can be undone at once. */
export function Agent({ desk, project, busy, run }: { desk: Desk; project: e.Project; busy: boolean; run: (job: (signal: AbortSignal) => Promise<void>) => Promise<void> }) {
  const [text, setText] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const log = useRef<HTMLOListElement>(null);
  useEffect(() => { const box = log.current?.parentElement; box?.scrollTo({ top: box.scrollHeight, behavior: "smooth" }); }, [turns]);

  function ask(words: string) {
    const wish = words.trim();
    if (!wish || busy) return;
    setText("");
    const n = turns.length, before = turns.slice(-3).filter((t) => t.say).map((t) => ({ ask: t.ask.slice(0, 1000), say: t.say.slice(0, 600) }));
    const show = (next: Partial<Turn>) => setTurns((all) => all.map((t, i) => i === n ? { ...t, ...next } : t));
    let rows: Row[] = [{ label: "Reading your timeline", state: "now" }];
    const mark = (i: number, state: Row["state"]) => { rows = rows.map((r, k) => k === i ? { ...r, state } : r); show({ rows }); };
    setTurns((all) => [...all, { ask: wish, say: "", rows }]);
    run(async (signal) => {
      const start = desk.project(), key = `drag-agent${Date.now()}`;
      try {
        const names = Object.fromEntries([...desk.library.values()].map((m) => [m.id, m.name]));
        const plan = (listened: boolean) => {
          const heard = heardOf(desk.ears());
          return send<Answer>("/api/edit", json({ ask: wish, before, listened, project: describe(start, names, heard, e.speech(start, heard), desk.now(), desk.picked()) }, signal));
        };
        const listen = async () => desk.setEars(await hear(desk.project(), desk.library, desk.ears(), signal));
        let reply = await plan(false);
        if (reply.steps.some((s) => s.do === "listen")) {
          rows = [{ label: "Listening to the video", state: "now" }];
          show({ rows });
          await listen();
          rows = [{ label: "Listened to the video", state: "done" }, { label: "Choosing the edits", state: "now" }];
          show({ rows });
          reply = await plan(true);
        }
        const steps = reply.steps.filter((s) => s.do !== "listen"), quick = steps.filter((s) => !["pauses", "captions", "voice", "direct", "narrate"].includes(s.do));
        // The times belong to the timeline as it was, so new speech goes in first and long pauses come out before a new voice is fitted.
        const slow = [...steps.filter((s) => s.do === "pauses"), ...steps.filter((s) => s.do === "voice"), ...steps.filter((s) => s.do === "direct"), ...steps.filter((s) => s.do === "captions")];
        const order: Step[] = [...steps.filter((s) => s.do === "narrate"), ...quick, ...slow];
        rows = order.map((s) => ({ label: name(s), state: "wait" }));
        show({ rows });
        const heard = spokenIn(start, desk.ears()), script = (heard && heard in languages ? heard : "en-IN") as Language;
        let applied = false;
        for (let i = 0; i < order.length; i++) {
          const s = order[i];
          mark(i, "now");
          if (quick.includes(s)) {
            if (!applied) {
              const rooms = Object.fromEntries([...desk.library.values()].filter((m) => m.seconds).map((m) => [m.id, m.seconds]));
              desk.commit(applySteps(desk.project(), quick, script, rooms), key);
              applied = true;
            }
          } else {
            if (s.do !== "narrate" && s.do !== "direct") await listen();
            const p = desk.project();
            if (s.do === "pauses") desk.commit(tighten(p, desk.ears()), key);
            if (s.do === "captions") desk.commit(await caption(s.latin === undefined ? p : { ...p, latin: s.latin || undefined }, desk.ears(), s.other ?? s.language, signal), key);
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
              if (made) { signal.throwIfAborted(); desk.addMedia(made.media); desk.commit(made.project, key); }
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
      }
    });
  }

  const captions = project.texts.find((t) => t.role === "caption");
  const empty = !project.clips.length, ideas = empty ? ["Give it a Hindi voice, a title and captions", "Take out the pauses and mistakes", "Add captions in Urdu"] : [
    ...!captions ? ["Add captions in the language I speak"] : [`Translate the captions into ${project.latin ? "Maithili" : captions.language === "te-IN" ? "Hindi" : "Telugu"}`],
    "Take out the pauses and mistakes",
    project.look === "plain" ? "Make it a punchy reel with a title" : "Make it calmer",
    ...!project.sounds.some((s) => s.ai) ? ["Voice it in Tamil, by a woman"] : ["Whisper the first line"],
  ];
  return (
    <div className="ed-agent">
      <div className="ed-log">
        {!turns.length && <div className="ed-hello"><h2>Say what you want changed</h2><p className="aside">In any language. The agent edits the timeline for you, and you can undo anything it does.</p></div>}
        <ol ref={log} aria-live="polite">
          {turns.map((t, i) => (
            <li key={i}>
              <p className="ed-ask">{t.ask}</p>
              {t.rows.length > 0 && <ul className="ed-steps">{t.rows.map((r, k) => <li key={k} data-state={r.state}>{r.state === "done" ? <Icon name="done" /> : <i aria-hidden="true" />}<span>{r.label}{r.state === "failed" && <span className="hidden"> (didn&rsquo;t finish)</span>}</span></li>)}</ul>}
              {t.say && <p>{t.say}</p>}
              {t.error && <p className="problem">{t.error}</p>}
              {t.before && t.after === project && t.before !== t.after && <button type="button" className="tool" onClick={() => desk.commit(t.before!)}><Icon name="undo" />Undo all of this</button>}
            </li>
          ))}
        </ol>
      </div>
      {!busy && ideas.length > 0 && !turns.length && <ul className="ed-ideas" aria-label="Ideas">{ideas.map((idea) => <li key={idea}><button type="button" className="tool" onClick={() => { if (empty) setText(idea); else ask(idea); }}>{idea}</button></li>)}</ul>}
      <form onSubmit={(event) => { event.preventDefault(); ask(text); }}>
        <textarea rows={2} maxLength={1000} value={text} aria-label="What should change?" placeholder={project.clips.length ? "Cut the part where I repeat myself" : "Add a video first, then ask here"} onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); ask(text); } }} />
        <div className="ed-send"><Speak label="Speak" limit={60} onText={(said) => setText((now) => (now ? `${now} ${said}` : said).slice(0, 1000))} /><button type="submit" className="button" disabled={busy || empty || !text.trim()}>Edit</button></div>
      </form>
    </div>
  );
}
