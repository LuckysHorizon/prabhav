"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons.tsx";

type Shot = { file: File; url: string };

/** Scans script pages with the camera: point, tap, and tap again for the next page. Nothing is sent until they choose to read the pages. */
export function Camera({ most, onDone, onClose, onUpload }: { most: number; onDone: (pages: File[]) => void; onClose: () => void; onUpload: () => void }) {
  const box = useRef<HTMLDialogElement>(null), view = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false), [problem, setProblem] = useState(""), [shots, setShots] = useState<Shot[]>([]), [said, setSaid] = useState("");
  const kept = useRef(shots);
  kept.current = shots;

  useEffect(() => {
    let gone = false;
    const dialog = box.current!;
    if (!dialog.open) dialog.showModal();
    (async () => {
      try {
        // The back camera on a phone. A laptop uses the one it has.
        const camera = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 2560 }, height: { ideal: 1920 } } });
        if (gone) { camera.getTracks().forEach((t) => t.stop()); return; }
        stream.current = camera;
        view.current!.srcObject = camera;
        await view.current!.play();
        if (!gone) setReady(true);
      } catch (error) {
        const name = error instanceof Error ? error.name : "";
        if (!gone) setProblem(name === "NotAllowedError" ? "The camera is blocked. Allow it in your browser's address bar, or upload a photo." : name === "NotFoundError" || !navigator.mediaDevices ? "We couldn't find a camera. Upload a photo or PDF." : "The camera couldn't start. Another app may be using it. Try again, or upload a photo.");
      }
    })();
    return () => { gone = true; stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; kept.current.forEach((s) => URL.revokeObjectURL(s.url)); };
  }, []);

  async function take() {
    const video = view.current;
    if (!ready || !video?.videoWidth || kept.current.length >= most) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    const picture = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.92));
    if (!picture) { setProblem("That photo didn't work. Try once more."); return; }
    const count = kept.current.length + 1;
    setShots((now) => [...now, { file: new File([picture], `page-${count}.jpg`, { type: "image/jpeg" }), url: URL.createObjectURL(picture) }]);
    setSaid(count < most ? `Page ${count} taken. Take the next page, or read ${count === 1 ? "it" : "them"} now.` : `Page ${count} taken. That is the most at one time.`);
  }
  function drop(n: number) {
    URL.revokeObjectURL(shots[n].url);
    setShots(shots.filter((_, i) => i !== n));
    setSaid(`Page ${n + 1} removed.`);
  }

  return (
    <dialog ref={box} className="camera" aria-labelledby="camera-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <header>
        <h2 id="camera-title">Scan your script</h2>
        <button type="button" className="tool" onClick={onClose} aria-label="Close the camera"><Icon name="close" /></button>
      </header>
      <div className="camera-view" data-ready={ready || undefined}>
        <video ref={view} muted playsInline aria-label="What the camera sees" />
        {ready && <span className="camera-guide" aria-hidden="true" />}
        {!ready && !problem && <p>Starting the camera…</p>}
        {problem && <div className="camera-problem"><p role="alert">{problem}</p><button type="button" className="button" onClick={onUpload}><Icon name="add" />Upload instead</button></div>}
      </div>
      <p className="camera-say" role="status">{said || (ready ? "Fit one page in the frame, in good light." : "")}</p>
      <footer>
        <ul aria-label="Pages taken">
          {shots.map((s, n) => <li key={s.url}><img src={s.url} alt={`Page ${n + 1}`} /><button type="button" onClick={() => drop(n)} aria-label={`Remove page ${n + 1}`}><Icon name="close" /></button></li>)}
        </ul>
        <button type="button" className="shutter" onClick={take} disabled={!ready || shots.length >= most} aria-label={shots.length ? "Take the next page" : "Take the photo"} />
        <button type="button" className="button" disabled={!shots.length} onClick={() => onDone(shots.map((s) => s.file))}>{shots.length > 1 ? `Read ${shots.length} pages` : "Read the page"}</button>
      </footer>
    </dialog>
  );
}
