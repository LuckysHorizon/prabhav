import type { SelfieSegmentation } from "@mediapipe/selfie_segmentation";

/** Finds people in a frame, on this device, so words can stand behind them. */
type Finder = (frame: HTMLCanvasElement) => Promise<CanvasImageSource>;
let loading: Promise<Finder | null> | undefined;
export const loadPerson = () => loading ??= (async () => {
  try {
    const page = window as unknown as { SelfieSegmentation?: typeof SelfieSegmentation };
    if (!page.SelfieSegmentation) await new Promise<void>((done, fail) => {
      const script = Object.assign(document.createElement("script"), { src: "/vision/selfie_segmentation.js", onload: () => done(), onerror: () => fail(new Error("The script didn't load")) });
      document.head.append(script);
    });
    const finder = new page.SelfieSegmentation!({ locateFile: (file) => `/vision/${file}` });
    finder.setOptions({ modelSelection: 0, selfieMode: false });
    let found: CanvasImageSource | null = null;
    finder.onResults((r) => { found = r.segmentationMask; });
    await finder.initialize();
    return async (frame) => {
      found = null;
      await finder.send({ image: frame });
      if (!found) throw new Error("No mask came back");
      return found;
    };
  } catch (error) {
    // Without it, the words stand in front instead.
    console.warn("The person cut-out couldn't start", error);
    return null;
  }
})();

const canvas = (side: number) => Object.assign(document.createElement("canvas"), { width: side, height: side });
let small: HTMLCanvasElement | undefined, count: HTMLCanvasElement | undefined, cut: HTMLCanvasElement | undefined;
// It works on one frame at a time, and the preview and a finished video can both ask.
let turn: Promise<unknown> = Promise.resolve();

/** Only the people in this picture and how far down their hair starts, from 0 to 1. Null when there is nobody. The canvas is reused for the next frame. */
export type Person = { picture: HTMLCanvasElement; head: number };
export function person(frame: HTMLCanvasElement): Promise<Person | null> {
  const mine = turn.then(() => find(frame));
  turn = mine.catch(() => {});
  return mine;
}
/** The middle of the people in a wide picture, from 0 to 1, for a window `room` of its width. `share` is how much of them fits in it. */
export function whereIs(frame: HTMLCanvasElement, room: number): Promise<{ centre: number; share: number } | null> {
  const mine = turn.then(async () => {
    const finder = await loadPerson();
    if (!finder) return null;
    small ??= canvas(256);
    small.getContext("2d")!.drawImage(frame, 0, 0, 256, 256);
    const side = 64, c = canvas(side).getContext("2d")!;
    try { c.drawImage(await finder(small), 0, 0, side, side); } catch { return null; }
    const data = c.getImageData(0, 0, side, side).data, columns = Array.from({ length: side }, (_, x) => { let sum = 0; for (let y = 0; y < side; y++) sum += data[(y * side + x) * 4 + 3] / 255; return sum; });
    const all = columns.reduce((a, b) => a + b, 0);
    if (all / (side * side) < 0.02) return null;
    const wide = Math.max(1, Math.round(room * side));
    let best = 0, most = -1;
    for (let x = 0; x + wide <= side; x++) { const inside = columns.slice(x, x + wide).reduce((a, b) => a + b, 0); if (inside > most) { most = inside; best = x; } }
    const inside = columns.slice(best, best + wide), weight = inside.reduce((a, b) => a + b, 0);
    return { centre: inside.reduce((sum, v, i) => sum + v * (best + i + 0.5), 0) / Math.max(0.001, weight) / side, share: most / all };
  });
  turn = mine.catch(() => {});
  return mine;
}
async function find(frame: HTMLCanvasElement) {
  const finder = await loadPerson();
  if (!finder) return null;
  small ??= canvas(256);
  count ??= canvas(32);
  cut ??= canvas(1);
  small.getContext("2d")!.drawImage(frame, 0, 0, 256, 256);
  let mask: CanvasImageSource;
  try { mask = await finder(small); } catch (error) { console.warn("The person cut-out missed a frame", error); return null; }
  const c = count.getContext("2d", { willReadFrequently: true })!;
  c.globalCompositeOperation = "copy";
  c.drawImage(mask, 0, 0, 32, 32);
  const alpha = c.getImageData(0, 0, 32, 32).data;
  let sum = 0;
  for (let i = 3; i < alpha.length; i += 4) sum += alpha[i] / 255;
  // Too little is a mistake, and too much would hide the words completely.
  const share = sum / 1024;
  if (share < 0.02 || share > 0.8) return null;
  let head = 0;
  while (head < 32 && Array.from({ length: 32 }, (_, x) => alpha[(head * 32 + x) * 4 + 3]).filter((a) => a > 128).length < 3) head++;
  if (head === 32) return null;
  if (cut.width !== frame.width || cut.height !== frame.height) { cut.width = frame.width; cut.height = frame.height; }
  const p = cut.getContext("2d")!;
  p.globalCompositeOperation = "copy";
  p.imageSmoothingQuality = "high";
  p.drawImage(mask, 0, 0, frame.width, frame.height);
  p.globalCompositeOperation = "source-in";
  p.drawImage(frame, 0, 0);
  p.globalCompositeOperation = "source-over";
  return { picture: cut, head: head / 32 };
}
