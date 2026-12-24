"use client";

import { useRef, useState } from "react";
import { compose } from "../../lib/compose.ts";
import { languages, type Language, type Scan, type ScanEvent, type ScannedScene } from "../../lib/types.ts";
import { explain, follow } from "./stream.ts";

export type Picked = { scene: string; language: Language; speaker?: "man" | "woman"; message: string };

const steps = { shrinking: "Preparing the photo", reading: "Reading the page", finding: "Finding the scenes" };

/** Makes a photo small enough to send. Redrawing it also removes its location data. */
async function shrink(file: File): Promise<Blob> {
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) throw new Error("This photo couldn't be opened. Use a JPG, a PNG or a PDF.");
  for (const [longest, quality] of [[2400, 0.88], [1800, 0.8]]) {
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
    if (small && small.size < 3_900_000) return small;
  }
  throw new Error("This photo couldn't be made small enough. Try a closer photo of one page.");
}

export function Scanner({ onPick }: { onPick: (picked: Picked) => void }) {
  const [step, setStep] = useState<keyof typeof steps | null>(null);
  const [error, setError] = useState("");
  const [scan, setScan] = useState<Scan | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  async function read(file: File) {
    setError("");
    setScan(null);
    try {
      const pdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
      if (pdf && file.size > 4_000_000) throw new Error("This PDF is over 4 MB. Take a photo of the page you need instead.");
      setStep("shrinking");
      const body = pdf ? file : await shrink(file);
      setStep("reading");
      const response = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body });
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
      setError(explain(problem));
    } finally {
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
  return (
    <div className="scan">
      <input
        ref={input} type="file" accept="image/*,application/pdf" hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // The same file can be chosen again.
          if (file) read(file);
        }}
      />
      <button type="button" className="scan-button" aria-disabled={Boolean(step)} aria-describedby="scan-hint" onClick={() => { if (!step) input.current?.click(); }}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h8M8 12h8M8 15h5" />
        </svg>
        {step ? `${steps[step]}…` : "Scan a script page"}
      </button>
      <p id="scan-hint" className="hint">A photo or PDF, typed or handwritten. We read the first 5 pages. Sarvam reads the file, and we don&rsquo;t keep a copy.</p>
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
                        <li key={p.name}><button type="button" className="quiet-button" lang={language!} onClick={() => pick(scene, p.name)}>{p.name}</button></li>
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
                          <button type="button" className="quiet-button" aria-label={`Make it stronger: ${l.text}`} onClick={() => pick(scene, l.by, l.text)}>Make it stronger</button>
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
    </div>
  );
}
