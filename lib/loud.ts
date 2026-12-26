/**
 * How loud a finished video sounds, measured the way ITU-R BS.1770 describes, and how to bring it to the level most
 * apps play at. Without this a quiet recording stays quiet next to everything else in a feed.
 */
export const target = -14, ceiling = -1;

/** Called every so often, so a page can stay awake while a long video is measured. */
type Rest = () => Promise<unknown> | void;
type Filter = [b0: number, b1: number, b2: number, a1: number, a2: number];

/** The standard's two filters, worked out for any sample rate: a lift for high sounds, then a cut for very low ones. */
function weighting(rate: number): Filter[] {
  const shelf = (): Filter => {
    const k = Math.tan((Math.PI * 1681.974450955533) / rate), q = 0.7071752369554196, high = 10 ** (3.999843853973347 / 20), band = high ** 0.4996667741545416, a = 1 + k / q + k * k;
    return [(high + (band * k) / q + k * k) / a, (2 * (k * k - high)) / a, (high - (band * k) / q + k * k) / a, (2 * (k * k - 1)) / a, (1 - k / q + k * k) / a];
  };
  const pass = (): Filter => {
    const k = Math.tan((Math.PI * 38.13547087602444) / rate), q = 0.5003270373238773, a = 1 + k / q + k * k;
    return [1, -2, 1, (2 * (k * k - 1)) / a, (1 - k / q + k * k) / a];
  };
  return [shelf(), pass()];
}

/** Loudness in LUFS over the whole sound. Silence and long quiet stretches don't count. -Infinity when there is nothing to hear. */
export async function loudness(channels: Float32Array[], rate: number, rest: Rest = () => {}): Promise<number> {
  const step = Math.round(rate / 10), steps = Math.floor(channels[0].length / step), power = new Float64Array(steps);
  for (const data of channels) {
    const [one, two] = weighting(rate);
    let a = 0, b = 0, c = 0, d = 0;
    for (let s = 0, i = 0; s < steps; s++) {
      if (s % 300 === 299) await rest();
      let sum = 0;
      for (const end = i + step; i < end; i++) {
        const x = data[i], y = one[0] * x + a;
        a = one[1] * x - one[3] * y + b; b = one[2] * x - one[4] * y;
        const z = two[0] * y + c;
        c = two[1] * y - two[3] * z + d; d = two[2] * y - two[4] * z;
        sum += z * z;
      }
      // Numbers too small to matter make some processors crawl through silence.
      if (Math.abs(a) + Math.abs(b) + Math.abs(c) + Math.abs(d) < 1e-15) a = b = c = d = 0;
      power[s] += sum / step;
    }
  }
  const level = (p: number) => -0.691 + 10 * Math.log10(p), blocks: number[] = [];
  for (let s = 0; s + 4 <= steps; s++) blocks.push((power[s] + power[s + 1] + power[s + 2] + power[s + 3]) / 4);
  const mean = (list: number[]) => list.reduce((sum, p) => sum + p, 0) / list.length;
  const heard = blocks.filter((p) => level(p) > -70);
  if (!heard.length) return -Infinity;
  const gate = level(mean(heard)) - 10;
  return level(mean(heard.filter((p) => level(p) > gate)));
}

/** How many decibels to add. Room noise with nobody speaking isn't blown up, and a big lift would only bring up hiss. */
export function lift(now: number): number {
  if (now < -50) return 0;
  const by = Math.max(-20, Math.min(15, target - now));
  return Math.abs(by) < 0.5 ? 0 : by;
}

/** Turns the sound up or down in place, and holds back the few peaks that would go over the ceiling, smoothly. */
export async function level(channels: Float32Array[], rate: number, rest: Rest = () => {}): Promise<{ before: number; by: number }> {
  const before = await loudness(channels, rate, rest), by = lift(before), gain = 10 ** (by / 20), top = 10 ** ((ceiling - 0.5) / 20), length = channels[0].length;
  // One gain for each millisecond, low enough for every peak near it, then eased so that it can't be heard working.
  const step = Math.max(1, Math.round(rate / 1000)), count = Math.ceil(length / step), hold = new Float32Array(count).fill(1);
  let over = false;
  for (let n = 0; n < count; n++) {
    if (n % 60_000 === 59_999) await rest();
    let peak = 0;
    for (const data of channels) for (let i = n * step, end = Math.min(length, i + step); i < end; i++) peak = Math.max(peak, Math.abs(data[i]));
    if (peak * gain > top) { hold[n] = top / (peak * gain); over = true; }
  }
  if (!by && !over) return { before, by };
  const ahead = 5, release = 1 - Math.exp(-1 / 80), smooth = new Float32Array(count);
  let last = 1;
  for (let n = 0; n < count; n++) {
    let low = 1;
    for (let k = n; k <= Math.min(count - 1, n + ahead); k++) low = Math.min(low, hold[k] + ((1 - hold[k]) * (k - n)) / (ahead + 1));
    last = low < last ? low : last + (low - last) * release;
    smooth[n] = last;
  }
  for (const data of channels) for (let i = 0; i < length; i++) {
    if (i % 4_000_000 === 3_999_999) await rest();
    const n = Math.floor(i / step), part = (i - n * step) / step, now = smooth[n], next = smooth[Math.min(count - 1, n + 1)];
    data[i] = Math.max(-top, Math.min(top, data[i] * gain * (now + (next - now) * part)));
  }
  return { before, by };
}
