import type { Said } from "./revoice.ts";
import type { Turn } from "./same.ts";

/** Tells two people apart by how high they speak. Instant and free, and sure only when the voices clearly differ. */

/** The usual pitch of a stretch of 16-bit speech, in semitones above 55 Hz. Null when hardly anything in it is voiced. */
export function pitchOf(sound: Buffer, hz: number, from: number, to: number): number | null {
  // 8,000 samples a second is plenty for a voice's lowest tone, and four times quicker to go through.
  const skip = Math.max(1, Math.round(hz / 8000)), rate = hz / skip, first = Math.round(from * hz), count = Math.floor((Math.min(to * hz, sound.length / 2) - first) / skip);
  const data = Float32Array.from({ length: Math.max(0, count) }, (_, i) => { let sum = 0; for (let n = 0; n < skip; n++) sum += sound.readInt16LE(Math.min(sound.length / 2 - 1, first + i * skip + n) * 2); return sum / skip / 32768; });
  const size = Math.round(rate * 0.04), low = Math.round(rate / 380), high = Math.round(rate / 75), found: number[] = [];
  for (let at = 0; at + size + high < data.length; at += size) {
    let power = 0;
    for (let i = at; i < at + size; i++) power += data[i] ** 2;
    if (power / size < 0.00005) continue;
    const match = (lag: number) => { let both = 0, other = 0; for (let i = at; i < at + size; i++) { both += data[i] * data[i + lag]; other += data[i + lag] ** 2; } return both / Math.sqrt(power * other + 1e-9); };
    const scores = Array.from({ length: high - low + 1 }, (_, i) => match(low + i)), top = Math.max(...scores);
    if (top < 0.6) continue;
    // Two, three and four periods match as well as one, so the shortest good match is the real one.
    const best = scores.findIndex((s, i) => s > top * 0.9 && s >= (scores[i - 1] ?? 0) && s >= (scores[i + 1] ?? 0));
    if (best >= 0) found.push(12 * Math.log2(rate / (low + best) / 55));
  }
  found.sort((a, b) => a - b);
  return found.length >= 4 ? found[found.length >> 1] : null;
}

/** Who speaks when, from the pitch of each line. Null when the lines don't fall into two clear groups. */
export function byPitch(sound: Buffer, hz: number, lines: Said[]): Turn[] | null {
  const heard = lines.flatMap((l) => { const pitch = pitchOf(sound, hz, l.from, l.to); return pitch === null ? [] : [{ ...l, pitch }]; }).sort((a, b) => a.pitch - b.pitch);
  if (heard.length < 2) return null;
  const mean = (list: typeof heard) => list.reduce((sum, l) => sum + l.pitch, 0) / list.length;
  let cut = 1, gap = 0;
  for (let i = 1; i < heard.length; i++) { const wide = heard[i].pitch - heard[i - 1].pitch; if (wide > gap) { gap = wide; cut = i; } }
  // A man and a woman are usually 7 to 11 semitones apart. One person's lines rarely leave a gap of 3 with 4.5 between the groups.
  if (gap < 3 || mean(heard.slice(cut)) - mean(heard.slice(0, cut)) < 4.5) return null;
  return heard.map((l, i) => ({ speaker_id: i < cut ? "low" : "high", start_time_seconds: l.from, end_time_seconds: l.to }));
}
