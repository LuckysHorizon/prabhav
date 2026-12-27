/** Saathi's voice and its small signals. One sound at a time. It must first be woken by a tap, as browsers ask. */
export function speaker() {
  let context: AudioContext | null = null, now: AudioBufferSourceNode | null = null, ticking = 0, until = 0;
  let meter: AnalyserNode | null = null;
  const known = new Map<string, Promise<AudioBuffer>>();
  const wake = () => { context ??= new AudioContext(); if (context.state !== "running") context.resume(); return context; };

  const stop = () => { const last = now; now = null; last?.stop(); };
  /** True when it played to the end, false when something else cut it off. */
  const play = (buffer: AudioBuffer) => new Promise<boolean>((done) => {
    stop();
    const source = wake().createBufferSource();
    source.buffer = buffer;
    if (!meter) { meter = context!.createAnalyser(); meter.fftSize = 512; meter.connect(context!.destination); }
    source.connect(meter);
    now = source;
    source.onended = () => { const whole = now === source; if (whole) { now = null; until = performance.now() + 300; } done(whole); };
    source.start();
  });
  const load = (url: string) => {
    let sound = known.get(url);
    if (!sound) {
      sound = fetch(url).then((r) => { if (!r.ok) throw new Error("missing"); return r.arrayBuffer(); }).then((data) => wake().decodeAudioData(data));
      known.set(url, sound);
      sound.catch(() => known.delete(url));
    }
    return sound;
  };
  const of = (sound: Float32Array, hz: number) => { const buffer = wake().createBuffer(1, Math.max(1, sound.length), hz); buffer.copyToChannel(Float32Array.from(sound), 0); return buffer; };

  const note = (pitch: number, at: number, long: number, loud: number) => {
    const c = wake(), tone = c.createOscillator(), level = c.createGain(), from = c.currentTime + at;
    tone.frequency.value = pitch;
    level.gain.setValueAtTime(0, from);
    level.gain.linearRampToValueAtTime(loud, from + 0.015);
    level.gain.exponentialRampToValueAtTime(0.0001, from + long);
    tone.connect(level).connect(c.destination);
    tone.start(from); tone.stop(from + long);
    until = Math.max(until, performance.now() + (at + long) * 1000 + 250);
  };
  /** Rising means "I'm listening", falling means "got it". Learned after hearing them once. */
  const signal = (kind: "listen" | "heard" | "missed") => {
    // One low note: "I heard something, and left it."
    if (kind === "missed") { note(260, 0, 0.14, 0.1); return; }
    const [a, b] = kind === "listen" ? [520, 780] : [780, 520];
    note(a, 0, 0.12, 0.18); note(b, 0.11, 0.16, 0.18);
    navigator.vibrate?.(kind === "listen" ? 40 : [25, 50, 25]);
  };
  const rest = () => { clearInterval(ticking); ticking = 0; };
  /** A soft tick while work goes on, so silence never feels like a crash. It waits while the voice speaks. */
  const work = () => { rest(); ticking = window.setInterval(() => { if (!now) note(330, 0, 0.09, 0.07); }, 2200); };
  const wave = new Float32Array(512);
  /** How loud the voice is right now, from 0 to 1. */
  const level = () => { if (!now || !meter) return 0; meter.getFloatTimeDomainData(wave); let sum = 0; for (const v of wave) sum += v * v; return Math.min(1, Math.sqrt(sum / wave.length) * 5); };
  return { wake, level, /** True while it can be heard, and for a moment after. */ sounding: () => Boolean(now) || performance.now() < until, awake: () => context?.state === "running", play, load, of, stop, signal, work, rest, close: () => { rest(); stop(); context?.close(); context = null; } };
}
