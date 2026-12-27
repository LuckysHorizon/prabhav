"use client";

import { useEffect, useRef, useState } from "react";
import { languages, type Take } from "../../lib/types.ts";
import { plan, shoot, type Film, type Shape } from "./film.ts";
import { WhatNext } from "../finish.tsx";
import { Icon } from "./icons.tsx";
import { quiet } from "./record.ts";
import { getSound, type Voice } from "./sound.ts";
import { explain } from "./stream.ts";

export type Part = { take: Take; voice: Voice };

/** Turns a line, and the same line in other languages, into a short video. All of it happens in this browser. */
export function Pitch({ main, others, onClose }: { main: Part; others: Part[]; onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [shape, setShape] = useState<Shape>("tall");
  const [picture, setPicture] = useState<{ name: string; image: ImageBitmap } | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const [film, setFilm] = useState<Film | null>(null);
  const [part, setPart] = useState(-1);
  const [made, setMade] = useState<{ url: string; file: File } | null>(null);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const work = useRef<AbortController | null>(null);
  const making = part >= 0;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "center" });
    return () => work.current?.abort();
  }, []);
  useEffect(() => () => { if (made) URL.revokeObjectURL(made.url); }, [made]);

  // Any change makes the last video out of date, and draws a new still.
  useEffect(() => {
    let current = true;
    setMade(null);
    const wait = setTimeout(async () => {
      try {
        const parts = [main, ...others.filter((o) => added.includes(o.take.id))];
        const shots = await Promise.all(parts.map(async (p) => ({ take: p.take, sound: await getSound(p.take, p.voice) })));
        const next = await plan({ title: title.trim(), shape, picture: picture?.image ?? null, shots, actor: Boolean(main.voice.actor) });
        if (!current || !canvas.current) return;
        canvas.current.width = next.width;
        canvas.current.height = next.height;
        next.draw(canvas.current, next.poster);
        setFilm(next);
        setError("");
      } catch (problem) {
        if (current) { setFilm(null); setError(explain(problem)); }
      }
    }, 250);
    return () => { current = false; clearTimeout(wait); };
    // `others` is rebuilt on every render, so its ids stand in for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, shape, picture, added, main.take.id, main.voice.key]);

  async function choose(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      const whole = await createImageBitmap(file);
      const scale = Math.min(1, 2400 / Math.max(whole.width, whole.height));
      const image = scale < 1 ? await createImageBitmap(whole, { resizeWidth: Math.round(whole.width * scale), resizeHeight: Math.round(whole.height * scale), resizeQuality: "high" }) : whole;
      setPicture({ name: file.name, image });
    } catch {
      setError("That picture can't be opened here. Use a JPG or PNG.");
    }
  }

  async function make() {
    if (!film || !canvas.current || making) return;
    quiet();
    setError("");
    setPart(0);
    const control = new AbortController();
    work.current = control;
    try {
      const { blob, kind } = await shoot(film, canvas.current, setPart, control.signal);
      if (control.signal.aborted) return;
      const file = new File([blob], `prabhav-${main.take.technique}.${kind}`, { type: blob.type });
      setMade({ url: URL.createObjectURL(blob), file });
    } catch (problem) {
      if (!control.signal.aborted) setError(problem instanceof Error && problem.message.startsWith("This browser") ? problem.message : "The video couldn't be made. Try again.");
    } finally {
      work.current = null;
      setPart(-1);
      if (canvas.current) film.draw(canvas.current, film.poster);
    }
  }

  async function share() {
    if (!made) return;
    try { await navigator.share({ files: [made.file] }); }
    catch (problem) { if (!(problem instanceof Error && problem.name === "AbortError")) setError("Sharing didn't open. Download the video and share it from there."); }
  }
  const canShare = Boolean(made && typeof navigator !== "undefined" && navigator.canShare?.({ files: [made.file] }));

  return (
    <section className="pitch" aria-labelledby={`pitch-${main.take.id}`}>
      <div className="pitch-screen" data-shape={shape}>
        <canvas ref={canvas} hidden={Boolean(made)} role="img" aria-label={film ? "A still from your video, showing the line" : "Your video will appear here"} />
        {made && <video src={made.url} controls playsInline aria-label="Your pitch video" />}
      </div>
      <div className="pitch-form">
        <h3 id={`pitch-${main.take.id}`} ref={heading} tabIndex={-1}>Make a pitch video</h3>
        <p>The words arrive as the voice says them. It&rsquo;s made on your device, so your picture never leaves it.</p>
        <label className="field">
          <span>Film title, if you want one</span>
          <input type="text" value={title} maxLength={60} disabled={making} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <fieldset disabled={making}>
          <legend>Shape</legend>
          <div className="pills">
            {([["tall", "Tall, for phones"], ["wide", "Wide, for a meeting"]] as const).map(([id, name]) => (
              <label key={id} className="pill">
                <input type="radio" name={`shape-${main.take.id}`} checked={shape === id} onChange={() => setShape(id)} /><span>{name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {others.length > 0 && (
          <fieldset disabled={making}>
            <legend>Then the same line in</legend>
            <div className="pills">
              {others.map(({ take }) => (
                <label key={take.id} className="pill">
                  <input type="checkbox" checked={added.includes(take.id)} onChange={(e) => setAdded(e.target.checked ? [...added, take.id] : added.filter((id) => id !== take.id))} />
                  <span lang={languages[take.language].html}>{languages[take.language].own}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="controls">
          <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" className="tool" disabled={making} onClick={() => picker.current?.click()}>{picture ? "Change picture" : "Add a picture"}</button>
          {picture && <button type="button" className="tool" disabled={making} onClick={() => setPicture(null)}>Remove picture</button>}
        </div>
        <div className="controls">
          {made ? (
            <>
              <a className="button" href={made.url} download={made.file.name}>Download video</a>
              {canShare && <button type="button" className="button light" onClick={share}>Share</button>}
            </>
          ) : making ? (
            <>
              <progress value={part} max={1} aria-label="Making the video" />
              <button type="button" className="tool" onClick={() => work.current?.abort()}><Icon name="stop" solid />Stop</button>
            </>
          ) : (
            <button type="button" className="button" aria-disabled={!film} onClick={make}>{film || error ? "Make the video" : "Getting ready…"}</button>
          )}
          <button type="button" className="tool" onClick={onClose}>Close</button>
        </div>
        {made && <WhatNext file={made.file} here="studio" />}
        <p className="message" role="status">{making ? "Making your video. Keep this page open." : made ? `Your video is ready. It's ${Math.round(film?.seconds ?? 0)} seconds long.` : ""}</p>
        {error && <p className="problem" role="alert">{error}</p>}
      </div>
    </section>
  );
}
