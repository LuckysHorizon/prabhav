"use client";

import { useEffect, useRef, useState } from "react";
import { toSrt, type Cue } from "../lib/captions.ts";
import { empty, newClip } from "../lib/editor.ts";
import { SaveFace, useSaved } from "./editor/tick.tsx";
import { dropFile, readFile, readWork, saveFile, saveWork } from "./editor/store.ts";
import type { Here } from "./places.ts";
import { Icon } from "./studio/icons.tsx";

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

const onward = [
  { to: "revoice", name: "Give it another language", icon: "sound" },
  { to: "describe", name: "Describe it aloud", icon: "eye" },
  { to: "access", name: "Check who it leaves out", icon: "person" },
] as const;
const parcel = "carried";

/** The same choices after every finished video. The file is handed over inside this browser, so nobody downloads it and adds it again. */
export function WhatNext({ file, here, edits = here !== "editor" }: { file: File; here: Here; /** Off when the editor is offered another way. */ edits?: boolean }) {
  const [state, setState] = useState<"" | "going" | "failed">(""), [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const video = document.createElement("video"), url = URL.createObjectURL(file);
    video.preload = "metadata"; video.onloadedmetadata = () => setSeconds(video.duration); video.src = url;
    return () => { video.onloadedmetadata = null; video.removeAttribute("src"); URL.revokeObjectURL(url); };
  }, [file]);
  async function go(to: string) {
    setState("going");
    try { await saveFile({ id: parcel, file }); leave(`/${to}#${parcel}`); } catch (error) { console.error(error); setState("failed"); }
  }
  // The other tools take 90 seconds at most, so a longer video isn't sent somewhere it can't be used.
  const others = seconds > 0 && seconds <= 90.5 ? onward.filter((o) => o.to !== here) : [];
  if (!edits && !others.length) return null;
  return (
    <section className="onward" aria-label="What next?">
      <h3>What next?</h3>
      <div>
        {edits && <ToEditor file={file} />}
        {others.map((o) => <button key={o.to} type="button" className="tool" disabled={state === "going"} onClick={() => go(o.to)}><Icon name={o.icon} />{o.name}</button>)}
      </div>
      {state === "failed" && <p className="problem" role="alert">This browser couldn&rsquo;t pass the video on. Download it and add it there.</p>}
    </section>
  );
}

/** Hands one long video to the tool that finds its best moments. */
export async function carryLong(file: File) { await saveFile({ id: parcel, file }); leave(`/shorts#long-${parcel}`); }

/** Opens a video handed over by another tool, once. `after` is the address to leave behind when the page has more than one way in. */
export function useCarried(add: (file: File) => void, hash: string = parcel, after = "") {
  const open = useRef(add), taken = useRef(false);
  open.current = add;
  useEffect(() => {
    if (location.hash !== `#${hash}` || taken.current) return;
    taken.current = true;
    history.replaceState(null, "", location.pathname + after);
    readFile(parcel).then((file) => { if (file) open.current(file instanceof File ? file : new File([file], "Your video.mp4", { type: "video/mp4" })); return dropFile(parcel); }).catch((error) => console.warn("The video couldn't be handed over", error));
  }, [hash, after]);
}
