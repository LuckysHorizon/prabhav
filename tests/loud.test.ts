import assert from "node:assert/strict";
import { test } from "node:test";
import { ceiling, level, lift, loudness, target } from "../lib/loud.ts";

const rate = 48000;
const tone = (size: number, seconds = 3, hz = 997) => Float32Array.from({ length: rate * seconds }, (_, i) => size * Math.sin((2 * Math.PI * hz * i) / rate));
const near = (a: number, b: number, by = 0.2) => assert.ok(Math.abs(a - b) <= by, `${a} is not near ${b}`);

test("the meter agrees with the standard's own reference tone", async () => {
  // BS.1770: a full-scale 997 Hz sine in one channel reads -3.01, and in both channels 0.
  near(await loudness([tone(1)], rate), -3.01, 0.05);
  near(await loudness([tone(1), tone(1)], rate), 0, 0.05);
  near(await loudness([tone(0.1), tone(0.1)], rate), -20, 0.05);
});

test("silence in between doesn't make a video read as quiet", async () => {
  const gaps = new Float32Array(rate * 9);
  gaps.set(tone(0.1), rate * 3);
  near(await loudness([gaps, gaps], rate), -20, 0.5);
  assert.equal(await loudness([new Float32Array(rate)], rate), -Infinity);
});

test("a quiet video is brought to the level apps play at, a loud one down to it", async () => {
  for (const size of [0.05, 0.9]) {
    const both = [tone(size), tone(size)];
    await level(both, rate);
    near(await loudness(both, rate), target);
  }
});

test("a sudden peak is held under the ceiling, and the rest keeps its shape", async () => {
  const sound = tone(0.06), top = 10 ** (ceiling / 20);
  for (let i = 0; i < 200; i++) sound[rate + i] = 0.95;
  const { by } = await level([sound], rate);
  assert.ok(sound.every((v) => Math.abs(v) <= top));
  near(Math.max(...sound.subarray(rate * 2, rate * 2 + 960)) / 0.06, 10 ** (by / 20), 0.05);
});

test("room noise isn't blown up, and small differences are left alone", async () => {
  assert.equal(lift(-60), 0);
  assert.equal(lift(-Infinity), 0);
  assert.equal(lift(-14.3), 0);
  assert.equal(lift(-40), 15);
});
