import { toWav } from "../studio/record.ts";

const hz = 16000, longest = 20, silent = 1.5, patience = 8;

export type Ears = { /** Stops now and keeps what was said. */ finish: () => void; drop: () => void };

/**
 * Records one request. It ends by itself when the person stops talking, so nobody has to find a stop button.
 * `onLevel` gets how loud it is, from 0 to 1. `onDone` gets nothing when nobody spoke.
 */
export async function listen(onLevel: (level: number) => void, onDone: (wav: Blob | null) => void): Promise<Ears> {
  const microphone = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const context = new AudioContext(), meter = context.createAnalyser(), recorder = new MediaRecorder(microphone), parts: Blob[] = [];
  meter.fftSize = 1024;
  context.createMediaStreamSource(microphone).connect(meter);
  const wave = new Float32Array(meter.fftSize), began = performance.now();
  let floor = 0.02, spoke = 0, heard = 0, keep = true;
  const stop = (kept: boolean) => { if (recorder.state !== "inactive") { keep = kept; recorder.stop(); } };
  const clock = setInterval(() => {
    meter.getFloatTimeDomainData(wave);
    const loud = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length), now = (performance.now() - began) / 1000;
    // The quietest moment so far is the room itself. A voice stands well above it.
    floor = Math.max(0.002, Math.min(floor, loud));
    if (loud > Math.max(0.012, floor * 3)) { heard += 0.05; spoke = now; }
    onLevel(Math.min(1, loud * 8));
    if (heard > 0.2 ? now - spoke > silent || now > longest : now > patience) stop(heard > 0.2);
  }, 50);
  recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  recorder.onstop = async () => {
    clearInterval(clock);
    microphone.getTracks().forEach((t) => t.stop());
    context.close();
    onLevel(0);
    if (keep) onDone(parts.length ? await toWav(new Blob(parts, { type: recorder.mimeType }), hz, longest).catch(() => null) : null);
  };
  recorder.start();
  return { finish: () => stop(true), drop: () => stop(false) };
}
