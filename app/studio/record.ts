"use client";

import { lendMic } from "../voice/mic.ts";
import { useEffect, useRef, useState } from "react";

/** One sound at a time across the page. Starting anything stops what came before. */
let stopCurrent: (() => void) | null = null;
export function takeOver(stop: () => void) {
  if (stopCurrent !== stop) stopCurrent?.();
  stopCurrent = stop;
}
export const quiet = () => { stopCurrent?.(); stopCurrent = null; };

/**
 * Plays a recording from its address. Download managers and some extensions stop players from
 * opening sound files, so if that happens the file is fetched and played from memory.
 * `wanted` says whether it should still play once the file is here.
 */
export async function playFile(sound: HTMLAudioElement, wanted: () => boolean) {
  try { await sound.play(); }
  catch (problem) {
    const name = problem instanceof Error ? problem.name : "";
    if (name === "AbortError") throw problem;
    if (name === "NotAllowedError") throw new Error("Your browser held the sound back. Press it again.");
    const url = await fetch(sound.src).then((r) => r.ok ? r.blob() : null).then((b) => b && URL.createObjectURL(b)).catch(() => null);
    if (!wanted()) { if (url) URL.revokeObjectURL(url); throw new DOMException("Stopped", "AbortError"); }
    if (!url) throw new Error("That recording didn’t load. If you use a download manager or an ad blocker, let this site play sound, then press it again.");
    sound.src = url;
    sound.addEventListener("ended", () => URL.revokeObjectURL(url), { once: true });
    await sound.play();
  }
}

/** One plain WAV: 16-bit, one channel. */
export function wavOf(data: Float32Array, hz: number): Blob {
  const out = new DataView(new ArrayBuffer(44 + data.length * 2));
  const word = (at: number, text: string) => [...text].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF"); out.setUint32(4, 36 + data.length * 2, true); word(8, "WAVEfmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, hz, true); out.setUint32(28, hz * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  word(36, "data"); out.setUint32(40, data.length * 2, true);
  data.forEach((v, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Blob([out.buffer], { type: "audio/wav" });
}

/** Browsers record in different formats. This makes one plain WAV from any of them. */
export async function toWav(recording: Blob, hz: number, limit: number): Promise<Blob> {
  const context = new AudioContext();
  try {
    const sound = await context.decodeAudioData(await recording.arrayBuffer());
    const length = Math.floor(Math.min(sound.duration, limit) * hz);
    const offline = new OfflineAudioContext(1, Math.max(length, 1), hz);
    const source = offline.createBufferSource();
    source.buffer = sound;
    source.connect(offline.destination);
    source.start();
    return wavOf((await offline.startRendering()).getChannelData(0), hz);
  } finally {
    context.close();
  }
}

/** How loud the microphone is right now, from 0 to 1. Only for showing: the recording doesn't pass through it. */
function listenTo(microphone: MediaStream, loud: { current: number }) {
  try {
    const context = new AudioContext(), ear = context.createAnalyser(), data = new Float32Array(1024);
    ear.fftSize = 1024;
    context.createMediaStreamSource(microphone).connect(ear);
    const id = setInterval(() => { ear.getFloatTimeDomainData(data); loud.current = Math.min(1, Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length) * 7); }, 50);
    return () => { clearInterval(id); loud.current = 0; context.close().catch(() => {}); };
  } catch { return () => {}; }
}

type Options = { hz: number; limit: number; natural?: boolean; onDone: (wav: Blob) => void };

/** Records from the microphone up to `limit` seconds. `natural` leaves the voice untouched, for copying it. */
export function useRecorder({ hz, limit, natural = false, onDone }: Options) {
  const [recording, setRecording] = useState(false);
  const [starting, setStarting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const active = useRef<{ stop: (keep: boolean) => void } | null>(null);
  const waking = useRef(false);
  const loud = useRef(0);
  const gone = useRef(false);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; active.current?.stop(false); };
  }, []);

  async function start() {
    if (active.current || waking.current) return;
    waking.current = true;
    setStarting(true);
    quiet();
    setError("");
    setSeconds(0);
    try {
      lendMic(true);
      const microphone = await navigator.mediaDevices.getUserMedia({
        audio: natural ? { echoCancellation: false, noiseSuppression: false, autoGainControl: true } : true,
      });
      if (gone.current) { microphone.getTracks().forEach((t) => t.stop()); lendMic(false); return; }
      const recorder = new MediaRecorder(microphone);
      const parts: Blob[] = [], deaf = listenTo(microphone, loud);
      let keep = true;
      const began = performance.now();
      const clock = setInterval(() => {
        const now = (performance.now() - began) / 1000;
        setSeconds(Math.floor(now));
        if (now >= limit) stop(true);
      }, 200);
      const stop = (keepIt: boolean) => {
        if (recorder.state === "inactive") return;
        keep = keepIt;
        recorder.stop();
      };
      recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      recorder.onstop = async () => {
        clearInterval(clock);
        deaf();
        microphone.getTracks().forEach((t) => t.stop());
        active.current = null;
        lendMic(false);
        if (gone.current) return;
        setRecording(false);
        if (!keep) return;
        try {
          const wav = await toWav(new Blob(parts, { type: recorder.mimeType }), hz, limit);
          if (!gone.current) done.current(wav);
        } catch {
          setError("That recording couldn't be used. Try once more.");
        }
      };
      active.current = { stop };
      recorder.start();
      setRecording(true);
      takeOver(() => stop(true));
    } catch (problem) {
      lendMic(false);
      const name = problem instanceof Error ? problem.name : "";
      setError(
        name === "NotAllowedError" ? "The microphone is blocked. Allow it in your browser's address bar, then try again."
        : name === "NotFoundError" ? "We couldn't find a microphone. Connect one, or type instead."
        : "The microphone couldn't start. Try again, or type instead.");
    } finally {
      waking.current = false;
      if (!gone.current) setStarting(false);
    }
  }

  return { recording, /** The microphone is waking up, or waiting to be allowed. */ starting, seconds, error, /** For the Orb. */ loud, start, stop: () => active.current?.stop(true), cancel: () => active.current?.stop(false) };
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
