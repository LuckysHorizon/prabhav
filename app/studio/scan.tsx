"use client";

import { useEffect, useRef, useState } from "react";
import { compose } from "../../lib/compose.ts";
import { languages, type Language, type Scan, type ScanEvent, type ScannedScene } from "../../lib/types.ts";
import { Camera } from "./camera.tsx";
import { Icon } from "./icons.tsx";
import { explain, follow } from "./stream.ts";

export type Picked = { scene: string; language: Language; speaker?: "man" | "woman"; message: string };

const steps = { shrinking: "Preparing the photo", reading: "Reading the page", finding: "Finding the scenes" };

const mostPages = 5, mostBytes = 3_900_000;
const isPdf = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);

/** Makes a photo small enough to send. Redrawing it also removes its location data. */
async function shrink(file: File, most = mostBytes): Promise<Blob> {
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) throw new Error("This photo couldn't be opened. Use a JPG, a PNG or a PDF.");
  for (const [longest, quality] of [[2400, 0.88], [1800, 0.8], [1500, 0.72]]) {
    const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    const pen = canvas.getContext("2d");
    if (!pen) break;
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (small && small.size < most) return small;
  }
  throw new Error("This photo couldn't be made small enough. Try a closer photo of one page.");
}

/** Several photos become one PDF, so their pages are read together and in order. */
async function bind(files: File[]): Promise<Blob> {
  const [{ PDFDocument }, photos] = await Promise.all([import("pdf-lib"), Promise.all(files.map((f) => shrink(f, (mostBytes - 50_000) / files.length)))]);
  const book = await PDFDocument.create();
  for (const photo of photos) {
    const picture = await book.embedJpg(await photo.arrayBuffer());
    book.addPage([picture.width, picture.height]).drawImage(picture, { x: 0, y: 0, width: picture.width, height: picture.height });
  }
  return new Blob([new Uint8Array(await book.save())], { type: "application/pdf" });
}

/** The buttons sit in the composer. What was found opens below it. */
export function useScanner(onPick: (picked: Picked) => void) {
  const [step, setStep] = useState<keyof typeof steps | null>(null);
  const [error, setError] = useState("");
  const [scan, setScan] = useState<Scan | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null), opener = useRef<HTMLButtonElement>(null), work = useRef<AbortController | null>(null);
  const [camera, setCamera] = useState(false), [pages, setPages] = useState<{ name: string; url?: string }[]>([]);
  useEffect(() => () => work.current?.abort(), []);
  useEffect(() => () => pages.forEach((p) => { if (p.url) URL.revokeObjectURL(p.url); }), [pages]);

  /** Photos or a PDF, from the camera, a file, a drop or a paste. */
  async function read(all: File[]) {
    if (work.current) return;
    const files = all.filter((f) => isPdf(f) || f.type.startsWith("image/"));
    setError("");
    if (!files.length) { setError("Use a photo (JPG or PNG) or a PDF."); return; }
    if (files.length > 1 && files.some(isPdf)) { setError("Add one PDF, or up to 5 photos, at a time."); return; }
    if (files.length > mostPages) { setError("That is more than 5 photos. Choose the 5 pages you need."); return; }
    setScan(null);
    setPages(files.map((f) => isPdf(f) ? { name: f.name } : { name: f.name, url: URL.createObjectURL(f) }));
    const stop = work.current = new AbortController(), file = files[0];
    try {
      const pdf = isPdf(file);
      if (pdf && file.size > 4_000_000) throw new Error("This PDF is over 4 MB. Take a photo of the page you need instead.");
      setStep("shrinking");
      const body = pdf ? file : files.length > 1 ? await bind(files) : await shrink(file);
      stop.signal.throwIfAborted();
      setStep("reading");
      const response = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body, signal: stop.signal });
      let result: Scan | undefined;
      await follow<ScanEvent>(response, (event) => {
        if ("step" in event) setStep(event.step);
        else result = event.scan;
      });
      if (!result) throw new Error("The connection dropped. Try the page again.");
      if (result.scenes.length) {
        setScan(result);
        requestAnimationFrame(() => heading.current?.focus());
      } else {
        onPick({ scene: result.text, language: result.language, message: "We read the page but found no clear scene. The text is in the box. Edit it, then write the lines." });
      }
    } catch (problem) {
      if (!stop.signal.aborted) setError(explain(problem));
    } finally {
      work.current = null;
      setPages([]);
      setStep(null);
    }
  }

  function pick(scene: ScannedScene, person: string, line?: string) {
    const who = scene.people.find((p) => p.name === person)?.who;
    onPick({
      scene: compose(scene, person, line), language: scan!.language, speaker: who === "unknown" ? undefined : who,
      message: `The scene is filled in for ${person}. ${who === "man" || who === "woman" ? "Check it, then write the lines." : "Choose who speaks it below, then write the lines."}`,
    });
  }

  const language = scan && languages[scan.language].html;
  const shut = () => { setCamera(false); requestAnimationFrame(() => opener.current?.focus({ preventScroll: true })); };
  /** What is being read, shown inside the box like an attachment. */
  const attached = pages.length > 0 && step && (
    <div className="attached">
      {pages.map((p, n) => p.url ? <img key={n} src={p.url} alt={`Page ${n + 1}`} /> : <span key={n} className="attached-pdf">PDF</span>)}
      <p>{pages.length === 1 && !pages[0].url && <strong>{pages[0].name}</strong>}<span>{steps[step]}…</span></p>
      <button type="button" className="speak-end" onClick={() => work.current?.abort()} aria-label="Stop reading"><Icon name="close" /></button>
    </div>
  );
  const button = (
    <>
      <input
        ref={input} type="file" accept="image/*,application/pdf" multiple hidden
        onChange={(e) => {
          const files = [...e.target.files ?? []];
          e.target.value = ""; // The same file can be chosen again.
          if (files.length) read(files);
        }}
      />
      <button ref={opener} type="button" className="tool" aria-disabled={Boolean(step)} aria-describedby="scan-hint" onClick={() => { if (!step) { setError(""); setCamera(true); } }}><Icon name="scan" />Scan</button>
      <button type="button" className="tool" aria-disabled={Boolean(step)} aria-describedby="scan-hint" onClick={() => { if (!step) input.current?.click(); }}><Icon name="add" />Upload</button>
      {camera && <Camera most={mostPages} onClose={shut} onDone={(files) => { shut(); read(files); }} onUpload={() => { shut(); input.current?.click(); }} />}
    </>
  );
  const panel = (
    <>
      <p id="scan-hint" className="small">Scan or upload up to 5 pages, typed or handwritten. You can also paste or drop them on the box. Sarvam reads your pages and recordings. We don&rsquo;t keep a copy.</p>
      <p className="hidden" role="status">{step ? steps[step] : ""}</p>
      {error && <p className="problem" role="alert">{error}</p>}
      {scan && (
        <section className="found" aria-labelledby="found-title">
          <h2 id="found-title" ref={heading} tabIndex={-1}>
            {scan.scenes.length === 1 ? "We found 1 scene" : `We found ${scan.scenes.length} scenes`}
          </h2>
          {scan.skipped > 0 && <p>We read the first {scan.pages} pages and left out {scan.skipped}.</p>}
          <ol>
            {scan.scenes.map((scene, i) => (
              <li key={i}>
                <h3 lang={language!}>{scene.title}</h3>
                <p lang={language!}>{scene.story}</p>
                {scene.people.length > 0 && (
                  <div className="who">
                    <span id={`who-${i}`}>Write a new line for</span>
                    <ul aria-labelledby={`who-${i}`}>
                      {scene.people.map((p) => (
                        <li key={p.name}><button type="button" className="tool" lang={language!} onClick={() => pick(scene, p.name)}>{p.name}</button></li>
                      ))}
                    </ul>
                  </div>
                )}
                {scene.lines.length > 0 && (
                  <details>
                    <summary>{scene.lines.length === 1 ? "Improve the line on the page" : `Improve one of the ${scene.lines.length} lines on the page`}</summary>
                    <ul className="page-lines">
                      {scene.lines.map((l, n) => (
                        <li key={n}>
                          <p lang={language!}><strong>{l.by}</strong> {l.text}</p>
                          <button type="button" className="tool" aria-label={`Make it stronger: ${l.text}`} onClick={() => pick(scene, l.by, l.text)}>Make it stronger</button>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
  return { button, panel, attached, read };
}
