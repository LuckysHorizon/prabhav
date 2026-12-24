"use client";

import { useRef, useState } from "react";
import { compose } from "../../lib/compose.ts";
import { languages, type Language, type Scan, type ScanEvent, type ScannedScene } from "../../lib/types.ts";
import { Icon } from "./icons.tsx";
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

/** The button sits in the composer. What was found opens below it. */
export function useScanner(onPick: (picked: Picked) => void) {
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
  const button = (
    <>
      <input
        ref={input} type="file" accept="image/*,application/pdf" hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // The same file can be chosen again.
          if (file) read(file);
        }}
      />
      <button type="button" className="tool" aria-disabled={Boolean(step)} aria-describedby="scan-hint" onClick={() => { if (!step) input.current?.click(); }}>
        <Icon name="scan" />{step ? `${steps[step]}…` : "Scan a page"}
      </button>
    </>
  );
  const panel = (
    <>
      <p id="scan-hint" className="small">Scan a photo or PDF, typed or handwritten, up to 5 pages. Sarvam reads your pages and recordings. We don&rsquo;t keep a copy.</p>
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
  return { button, panel };
}
