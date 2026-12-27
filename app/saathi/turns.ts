/** Works out on the device when someone starts and stops talking, so nothing is sent while nobody speaks. */

/** How much this sounds like a voice, from 0 to 1. A voice repeats itself 65 to 400 times a second, and a deep one is near the bottom of that. Fans, clicks and traffic don't. */
export function voicing(wave: Float32Array, hz: number): number {
  const step = Math.max(1, Math.floor(hz / 3000)), rate = hz / step, n = Math.floor(wave.length / step), x = new Float32Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) { let sum = 0; for (let k = 0; k < step; k++) sum += wave[i * step + k]; x[i] = sum / step; mean += x[i] / n; }
  for (let i = 0; i < n; i++) x[i] -= mean;
  // Only the hum of the voice is wanted here, not the hiss and ring of the mouth.
  for (let pass = 0; pass < 4; pass++) for (let i = n - 1; i > 0; i--) x[i] = (x[i] + x[i - 1]) / 2;
  let best = 0;
  for (let lag = Math.floor(rate / 400); lag <= Math.min(Math.ceil(rate / 65), Math.floor(n * 0.6)); lag++) {
    let both = 0, a = 0, b = 0;
    for (let i = 0; i + lag < n; i++) { both += x[i] * x[i + lag]; a += x[i] ** 2; b += x[i + lag] ** 2; }
    if (a > 0 && b > 0) best = Math.max(best, both / Math.sqrt(a * b));
  }
  return best;
}

/** How much like a voice is enough. */
export const human = 0.6;
export const pause = 1.5, longestTurn = 20;
/** Seconds of voice that start a turn, and that make it real. "Stop" is only half a second long, so these are short. */
const least = 0.19, enough = 0.15;

/**
 * Hears turns in a stream of loudness. `guarded` is while Saathi or the video is making sound:
 * then a voice must be clearly louder than that sound before it counts as cutting in.
 */
export function turns() {
  let floor = 0.01, echo = 0, sounding = 0, run = 0, talking = false, spoke = 0, quiet = 0, long = 0, vowel = 0;
  const reset = () => { run = 0; vowel = 0; talking = false; spoke = 0; quiet = 0; long = 0; };
  return {
    reset,
    get talking() { return talking; },
    push(loud: number, voiced: boolean, seconds: number, guarded: boolean): "start" | "end" | "nothing" | null {
      if (!talking) {
        if (guarded) {
          // Its own sound, as the microphone hears it. The first half second sets it, then it follows slowly.
          echo = sounding < 0.5 ? Math.max(sounding ? echo : 0, loud) : echo + Math.min(loud - echo, echo + 0.005) * 0.03;
          sounding += seconds;
        } else {
          sounding = 0;
          // It rises slowly, or a sudden loud word would count as the room and hide itself.
          floor = Math.min(0.05, Math.max(0.002, loud < floor ? loud : floor + Math.min(loud - floor, floor) * 0.02));
        }
        const bar = guarded ? Math.max(0.035, echo * 2.5) : Math.max(0.012, floor * 3);
        const now = loud > bar && !(guarded && sounding <= 0.5);
        // Words are part vowel, part hiss. A hiss counts half, and only right after a vowel, so a fan never adds up.
        vowel = now && voiced ? 0.2 : Math.max(0, vowel - seconds);
        run = now && voiced ? run + seconds : now && vowel > 0 ? run + seconds / 2 : Math.max(0, run - seconds / 4);
        if (run < least) return null;
        talking = true; spoke = run; vowel = 0; quiet = 0; long = run; run = 0;
        return "start";
      }
      long += seconds;
      if (loud > Math.max(0.01, floor * 2.2)) { quiet = 0; if (voiced) spoke += seconds; } else quiet += seconds;
      if (quiet < pause && long < longestTurn) return null;
      const real = spoke >= enough;
      reset();
      return real ? "end" : "nothing";
    },
  };
}

const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
/** True when what was heard is what was just being said out loud: the phone heard itself. */
export function isEcho(heard: string, playing: string): boolean {
  const mine = new Set(words(playing)), theirs = words(heard);
  return theirs.length > 2 && theirs.filter((w) => mine.has(w)).length / theirs.length >= 0.7;
}
