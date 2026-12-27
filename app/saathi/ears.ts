import { toWav, wavOf } from "../studio/record.ts";
import { human, turns, voicing } from "./turns.ts";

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

/** What the open ear may do now. "guarded" is while something plays aloud, "shut" is while it must not listen. */
export type Hold = "open" | "guarded" | "shut";
export type OpenEar = { /** Takes the next thing said now, without waiting for the pause at its end. */ finish: () => void; reset: () => void; close: () => void };

/**
 * Keeps listening on the device, and hands over one turn at a time once the person has stopped talking.
 * Silence, fans and bumps never leave the device. `over` is true when they cut in on something playing.
 */
export async function keepEar({ hold, onLevel, onStart, onDone, onLost }: {
  hold: () => Hold; onLevel: (level: number) => void; onStart: (over: boolean) => void;
  onDone: (wav: Blob | null, over: boolean) => void; onLost: () => void;
}): Promise<OpenEar> {
  const microphone = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const context = new AudioContext();
  try {
    if (context.state !== "running") context.resume().catch(() => {});
    await context.audioWorklet.addModule("/saathi-ears.js");
  } catch (error) { microphone.getTracks().forEach((t) => t.stop()); context.close(); throw error; }
  const rate = context.sampleRate, node = new AudioWorkletNode(context, "saathi-ears", { numberOfOutputs: 0 }), turn = turns();
  context.createMediaStreamSource(microphone).connect(node);
  let kept: Float32Array[] = [], cutIn = false, closed = false;
  const reset = () => { kept = []; turn.reset(); onLevel(0); };
  const hand = async () => {
    const parts = kept, over = cutIn;
    reset();
    const sound = new AudioBuffer({ length: parts.reduce((n, p) => n + p.length, 0), sampleRate: rate, numberOfChannels: 1 });
    let at = 0;
    for (const p of parts) { sound.copyToChannel(p as Float32Array<ArrayBuffer>, 0, at); at += p.length; }
    const offline = new OfflineAudioContext(1, Math.max(1, Math.floor(Math.min(sound.duration, longest) * hz)), hz), source = offline.createBufferSource();
    source.buffer = sound; source.connect(offline.destination); source.start();
    const wav = await offline.startRendering().then((b) => wavOf(b.getChannelData(0), hz), () => null);
    if (!closed) onDone(wav, over);
  };
  node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
    const now = hold();
    if (closed || now === "shut") { if (kept.length) reset(); return; }
    const loud = Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length), seconds = data.length / rate, before = turn.talking;
    kept.push(data);
    // Until someone talks, only the last moment is kept, so that their first word isn't lost.
    if (!before) while (kept.length * seconds > 1.1) kept.shift();
    const news = turn.push(loud, voicing(data, rate) > human, seconds, now === "guarded");
    if (turn.talking) onLevel(Math.min(1, loud * 8));
    if (news === "start") { cutIn = now === "guarded"; onStart(cutIn); }
    else if (news === "end") hand();
    else if (news === "nothing") { const over = cutIn; reset(); onDone(null, over); }
  };
  const close = () => { if (closed) return; closed = true; kept = []; node.port.onmessage = null; microphone.getTracks().forEach((t) => t.stop()); context.close(); onLevel(0); };
  // A call, or another app, can take the microphone away.
  microphone.getAudioTracks()[0]?.addEventListener("ended", () => { if (!closed) { close(); onLost(); } });
  return { finish: () => { if (turn.talking) hand(); }, reset, close };
}
