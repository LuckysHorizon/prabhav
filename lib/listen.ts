/** Simple measurements of a recording, so we can choose between takes. 16-bit, one channel, 24 kHz. */

const rate = 8000; // Enough for pitch, and nine times less work.

function thin(sound: Buffer) {
  const out = new Float32Array(Math.floor(sound.length / 6));
  for (let i = 0; i < out.length; i++) {
    out[i] = (sound.readInt16LE(i * 6) + sound.readInt16LE(i * 6 + 2) + sound.readInt16LE(i * 6 + 4)) / 98304;
  }
  return out;
}

const spread = (values: number[]) => {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
};
const at = (sorted: number[], part: number) => sorted[Math.floor((sorted.length - 1) * part)] ?? 0;

/**
 * life: higher means more movement in pitch and loudness. Flat, robotic speech has little of either.
 * voiced: how much of the speech has a pitch at all. A real whisper has almost none.
 * level: how loud the speech is, in dB, without the pauses.
 */
export function measure(sound: Buffer) {
  const x = thin(sound);
  const size = 320, step = 160, low = 18, high = 123; // Pitch from 65 to 440 Hz
  const levels: number[] = [], pitches: number[] = [];
  let power = 0;
  for (let start = 0; start + size + high < x.length; start += step) {
    let energy = 0;
    for (let i = 0; i < size; i++) energy += x[start + i] ** 2;
    const level = 10 * Math.log10(energy / size + 1e-9);
    if (level < -48) continue;
    levels.push(level);
    power += energy / size;
    let best = 0, lag = 0;
    for (let l = low; l < high; l++) {
      let product = 0, other = 0;
      for (let i = 0; i < size; i += 2) {
        product += x[start + i] * x[start + i + l];
        other += x[start + i + l] ** 2;
      }
      const match = product / Math.sqrt((energy / 2) * other + 1e-12);
      if (match > best + 0.02) { best = match; lag = l; }
    }
    if (best > 0.6) pitches.push(12 * Math.log2(rate / lag));
  }
  if (levels.length < 5) return { life: 0, voiced: 0, level: -90 };
  const voiced = pitches.length / levels.length, level = 10 * Math.log10(power / levels.length + 1e-9);
  levels.sort((a, b) => a - b);
  pitches.sort((a, b) => a - b);
  const middle = at(pitches, 0.5);
  const near = pitches.filter((p) => Math.abs(p - middle) < 11); // Drops octave mistakes
  const movement = near.length > 10 ? spread(near) : 0;
  return { life: movement + (at(levels, 0.95) - at(levels, 0.2)) / 8, voiced, level };
}

export const life = (sound: Buffer) => measure(sound).life;

/** Quiet gaps of 0.12 s or more, as [start, end] in seconds. */
export function gaps(sound: Buffer) {
  const x = thin(sound), step = 80;
  const found: [number, number][] = [];
  let from = -1;
  for (let start = 0; start + step <= x.length; start += step) {
    let energy = 0;
    for (let i = 0; i < step; i++) energy += x[start + i] ** 2;
    const quiet = energy / step < 1e-5; // -50 dB
    if (quiet && from < 0) from = start;
    if (!quiet && from >= 0) {
      if (start - from >= 0.12 * rate) found.push([from / rate, start / rate]);
      from = -1;
    }
  }
  return found;
}

/**
 * When each beat starts. Guessed from its length, then moved to the nearest pause. The guess counts only
 * time spent speaking, and starts again from each pause it finds, so a long line doesn't drift.
 */
export function beatTimes(sound: Buffer, lengths: number[]) {
  const total = sound.length / 48000;
  let quiet = 0;
  const pauses = gaps(sound).map(([start, end]) => {
    const spoken = start - quiet;
    quiet += end - start;
    return { spoken, end, long: end - start };
  });
  const speaking = total - quiet;
  const clock = (spoken: number) => spoken + pauses.reduce((sum, p) => sum + (p.spoken < spoken ? p.long : 0), 0);
  let left = lengths.reduce((a, b) => a + b, 0), at = 0, last = 0;
  return lengths.map((_, i) => {
    if (i === 0) return 0;
    const guess = at + (lengths[i - 1] / left) * (speaking - at);
    left -= lengths[i - 1];
    const reach = Math.max(0.7, (guess - at) * 0.35);
    const worth = (p: (typeof pauses)[number]) => Math.min(p.long, 0.8) - Math.abs(p.spoken - guess) * 0.5;
    const near = pauses
      .filter((p) => p.end > last + 0.2 && p.spoken > at && Math.abs(p.spoken - guess) < reach)
      .sort((a, b) => worth(b) - worth(a))[0];
    at = near?.spoken ?? guess;
    last = Math.max(last, near?.end ?? clock(guess));
    return Number(last.toFixed(2));
  });
}
