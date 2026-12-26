"use client";

import { useEffect, useRef, useState } from "react";
import { toSrt, type Cue } from "../lib/captions.ts";
import { empty, newClip } from "../lib/editor.ts";
import { SaveFace, useSaved } from "./editor/tick.tsx";
import { readWork, saveFile, saveWork } from "./editor/store.ts";

/** What every finished video can do next, wherever it was made. */

let leaving = false;
/** Goes to another page on purpose, without asking whether to lose the work here. */
export function leave(to: string) { leaving = true; location.assign(to); }

/** Asks before a page with unsaved work is closed or left. `work` names the latest version of it. Downloading or sharing it counts as saved. */
export function useLeave(work: string | undefined) {
  const saved = useRef<string>(undefined), now = useRef(work);
  now.current = work;
  useEffect(() => {
    leaving = false;
    const unsaved = () => !leaving && now.current !== undefined && now.current !== saved.current;
    const close = (e: BeforeUnloadEvent) => { if (unsaved()) e.preventDefault(); };
    const click = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a");
      if (!link) return;
      if (link.download) { saved.current = now.current; return; }
      const away = link.origin === location.origin && link.pathname !== location.pathname && !link.target && !e.ctrlKey && !e.metaKey && !e.shiftKey;
      if (!away || !unsaved()) return;
      if (confirm("You haven't downloaded your work here. Leave this page and lose it?")) leaving = true;
      else { e.preventDefault(); e.stopImmediatePropagation(); }
    };
    addEventListener("beforeunload", close);
    document.addEventListener("click", click, true);
    return () => { removeEventListener("beforeunload", close); document.removeEventListener("click", click, true); };
  }, []);
  return () => { saved.current = now.current; };
}

export function saveCaptions(cues: Cue[], video: string) {
  const url = URL.createObjectURL(new Blob([toSrt(cues)], { type: "application/x-subrip" }));
  Object.assign(document.createElement("a"), { href: url, download: `${video.replace(/\.\w+$/, "")}.srt` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export function Captions({ cues, video }: { cues: Cue[]; video: string }) {
  const [saved, mark] = useSaved();
  if (!cues.length) return null;
  return <button type="button" className="tool" onClick={() => { saveCaptions(cues, video); mark(); }}><SaveFace saved={saved}>Captions (.srt)</SaveFace></button>;
}

/** Opens a finished video in the editor as a new project, to trim it or add music and titles. Asks first if a project is already there. */
export function ToEditor({ file }: { file: File }) {
  const [state, setState] = useState<"" | "ask" | "opening" | "failed">("");
  async function open(sure: boolean) {
    try {
      if (!sure && (await readWork().catch(() => undefined))?.project.clips.length) { setState("ask"); return; }
      setState("opening");
      const video = Object.assign(document.createElement("video"), { preload: "metadata", src: URL.createObjectURL(file) });
      await new Promise((done, fail) => { video.onloadedmetadata = done; video.onerror = fail; });
      const { videoWidth: w, videoHeight: h, duration } = video, id = `m${Date.now().toString(36)}`, name = file.name.replace(/\.\w+$/, "");
      URL.revokeObjectURL(video.src);
      await saveFile({ id, file });
      await saveWork({ project: { ...empty(), name, shape: w > h * 1.2 ? "wide" : h > w * 1.2 ? "tall" : "square", clips: [newClip(id, duration, false)] }, heard: {}, spoken: {}, media: [{ id, name: file.name }] });
      leave("/editor");
    } catch (error) { console.error(error); setState("failed"); }
  }
  if (state === "ask") return (
    <>
      <p className="aside" role="status">The editor already has a project. This video would replace it.</p>
      <button type="button" className="button light" onClick={() => open(true)}>Replace it</button>
      <button type="button" className="tool" onClick={() => setState("")}>Keep it</button>
    </>
  );
  return (
    <>
      <button type="button" className="tool" disabled={state === "opening"} onClick={() => open(false)}>{state === "opening" ? "Opening…" : "Open in the editor"}</button>
      {state === "failed" && <p className="problem" role="alert">This browser couldn&rsquo;t pass the video on. Download it and add it in the editor.</p>}
    </>
  );
}
