import type { CanvasSink, InputAudioTrack } from "mediabunny";
import { findCuts, moments, share, type Footage } from "../../lib/templates.ts";

export type Still = { at: number; url: string; picture: HTMLCanvasElement };
/** A clip, opened in this browser. The file itself is never sent anywhere. */
export type Clip = {
  id: string; name: string; note: string; footage: Footage; stills: Still[];
  image?: ImageBitmap;
  video?: { sink: CanvasSink; first: number; sound: InputAudioTrack | null };
  close: () => void;
};

export const [tall, high] = [1080, 1920];
const cell = 240;
export const mostClips = 12;
const longestClip = 600;

const canvasOf = (width: number, height: number) => Object.assign(document.createElement("canvas"), { width, height });

function still(at: number, source: CanvasImageSource, width: number, height: number): Still {
  const scale = Math.min(cell / width, cell / height);
  const picture = canvasOf(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  picture.getContext("2d")!.drawImage(source, 0, 0, picture.width, picture.height);
  return { at, picture, url: picture.toDataURL("image/jpeg", 0.75) };
}

const side = 32;
const looker = () => {
  const pen = canvasOf(side, side).getContext("2d", { willReadFrequently: true })!;
  return (source: CanvasImageSource) => {
    pen.drawImage(source, 0, 0, side, side);
    const { data } = pen.getImageData(0, 0, side, side);
    return Uint8Array.from({ length: side * side }, (_, i) => (data[i * 4] * 77 + data[i * 4 + 1] * 150 + data[i * 4 + 2] * 29) >> 8);
  };
};

/** 0 for a black, flat or shaking picture, up to 1 for a clear one. */
function quality(now: Uint8Array, before?: Uint8Array) {
  const mean = now.reduce((a, b) => a + b, 0) / now.length;
  const contrast = Math.sqrt(now.reduce((a, b) => a + (b - mean) ** 2, 0) / now.length);
  const moved = before ? now.reduce((a, b, i) => a + Math.abs(b - before[i]), 0) / now.length : 0;
  return Math.min(1, contrast / 45) * 0.5 + (mean > 35 && mean < 225 ? 0.3 : 0) + Math.max(0, 1 - moved / 35) * 0.2;
}

async function open(file: File) {
  const m = await import("mediabunny");
  const input = new m.Input({ formats: m.ALL_FORMATS, source: new m.BlobSource(file) });
  const cannot = new Error(`This browser can't open ${file.name}. Save it as an MP4 (H.264) and add it again.`);
  try {
    if (!await input.canRead()) throw cannot;
    const track = await input.getPrimaryVideoTrack();
    if (!track || !await track.canDecode()) throw cannot;
    const first = Math.max(0, await track.getFirstTimestamp());
    const seconds = await track.computeDuration() - first;
    if (!(seconds > 0.3)) throw cannot;
    if (seconds > longestClip) throw new Error(`${file.name} is longer than 10 minutes. Trim it first.`);
    return { m, input, track, first, seconds };
  } catch (error) {
    input.dispose();
    throw error instanceof Error && error.message.includes(file.name) ? error : cannot;
  }
}

/** Looks through a video a few times a second. */
async function look({ m, track, first, seconds }: Awaited<ReturnType<typeof open>>, every: number) {
  const see = looker();
  const small = new m.CanvasSink(track, { width: 64, height: 64, fit: "fill", poolSize: 2 });
  const times = Array.from({ length: Math.max(1, Math.floor(seconds / every)) }, (_, i) => first + i * every);
  const frames: Uint8Array[] = [];
  for await (const frame of small.canvasesAtTimestamps(times)) frames.push(frame ? see(frame.canvas) : frames.at(-1) ?? new Uint8Array(side * side));
  return frames;
}

export async function readClip(file: File): Promise<Clip> {
  const base = { id: crypto.randomUUID(), name: file.name, note: "" };
  if (file.type.startsWith("image/")) {
    let whole: ImageBitmap;
    try { whole = await createImageBitmap(file); } catch { throw new Error(`${file.name} can't be opened here. Use a JPG or PNG.`); }
    const scale = Math.min(1, 2600 / Math.max(whole.width, whole.height));
    const image = scale < 1 ? await createImageBitmap(whole, { resizeWidth: Math.round(whole.width * scale), resizeHeight: Math.round(whole.height * scale), resizeQuality: "high" }) : whole;
    if (image !== whole) whole.close();
    return { ...base, image, footage: { seconds: 0, still: true, frames: [], cuts: [] }, stills: [still(0, image, image.width, image.height)], close: () => image.close() };
  }
  const opened = await open(file);
  const { m, input, track, first, seconds } = opened;
  try {
    const every = Math.max(0.2, seconds / 300);
    const grey = await look(opened, every);
    const footage: Footage = {
      seconds, still: false, cuts: findCuts(grey, every),
      frames: grey.map((g, i) => ({ at: i * every, good: quality(g, grey[i - 1]) })),
    };
    const stills: Still[] = [];
    const wanted = moments(footage, Math.min(16, Math.max(3, Math.ceil(seconds / 2.5))));
    const sink = new m.CanvasSink(track, { width: tall, height: high, fit: "cover", poolSize: 3 });
    let n = 0;
    // The stills show exactly what the finished frame will show, after cropping.
    for await (const frame of sink.canvasesAtTimestamps(wanted.map((at) => first + at))) {
      if (frame) stills.push(still(wanted[n], frame.canvas, tall, high));
      n++;
    }
    if (!stills.length) throw new Error(`${file.name} has no pictures we can use.`);
    const sound = await input.getPrimaryAudioTrack();
    return {
      ...base, footage, stills, close: () => input.dispose(),
      video: { sink, first, sound: sound && await sound.canDecode() ? sound : null },
    };
  } catch (error) {
    input.dispose();
    throw error;
  }
}

/** Reads only the timing of a video, to use as a template. */
export async function readTiming(file: File) {
  const opened = await open(file);
  try {
    const length = Math.min(opened.seconds, 60), every = 0.1;
    const cuts = findCuts(await look({ ...opened, seconds: length }, every), every);
    return { cuts, length };
  } finally {
    opened.input.dispose();
  }
}

/** Numbered stills on a few sheets, so the model can point at a moment by its number. */
export function contactSheets(clips: Clip[], most: number) {
  const given = share(clips.map((c) => c.stills.length), most);
  const frames = clips.flatMap((clip, i) => {
    const step = clip.stills.length / given[i];
    return Array.from({ length: given[i] }, (_, n) => ({ clip: i, still: clip.stills[Math.floor(n * step)] }));
  });
  const [across, down] = [4, 3], sheets: string[] = [];
  for (let from = 0; from < frames.length; from += across * down) {
    const page = frames.slice(from, from + across * down);
    const sheet = canvasOf(across * cell, Math.ceil(page.length / across) * cell);
    const pen = sheet.getContext("2d")!;
    pen.fillStyle = "#808080";
    pen.fillRect(0, 0, sheet.width, sheet.height);
    page.forEach(({ still: { picture } }, i) => {
      const x = (i % across) * cell, y = Math.floor(i / across) * cell;
      pen.drawImage(picture, x + (cell - picture.width) / 2, y + (cell - picture.height) / 2);
      pen.fillStyle = "#000";
      pen.fillRect(x, y, 50, 38);
      pen.fillStyle = "#fff";
      pen.font = "bold 28px sans-serif";
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillText(String(from + i + 1), x + 25, y + 20);
    });
    sheets.push(sheet.toDataURL("image/jpeg", 0.75));
  }
  return { sheets, frames: frames.map(({ clip, still: { at } }) => ({ clip, at, ...clips[clip].note.trim() ? { note: clips[clip].note.trim() } : {} })) };
}
