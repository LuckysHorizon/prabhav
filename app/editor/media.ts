import type { InputVideoTrack } from "mediabunny";
import { newId } from "../../lib/editor.ts";

/** A file opened in this browser. It is never sent anywhere. */
export type Media = {
  id: string; name: string; kind: "video" | "image" | "sound"; file: Blob; seconds: number; width: number; height: number;
  /** A larger still, for showing looks. */
  still: string; thumbs: string[]; peaks: number[]; buffer: AudioBuffer | null; image?: ImageBitmap; track?: InputVideoTrack; first: number; close: () => void;
};
/** One peak for every twentieth of a second. */
export const peakStep = 0.05;
export const longestVideo = 600, rate = 48000;

export function peaksOf(buffer: AudioBuffer): number[] {
  const data = buffer.getChannelData(0), step = Math.round(buffer.sampleRate * peakStep);
  return Array.from({ length: Math.ceil(data.length / step) }, (_, i) => {
    let most = 0;
    for (let n = i * step; n < Math.min(data.length, (i + 1) * step); n += 8) most = Math.max(most, Math.abs(data[n]));
    return Math.round(most * 100) / 100;
  });
}

export async function openMedia(file: Blob, name: string, id = newId("m")): Promise<Media> {
  const base = { id, name, file, first: 0, still: "", thumbs: [] as string[], peaks: [] as number[], buffer: null, width: 0, height: 0, close: () => {} };
  if (file.type.startsWith("image/")) {
    let whole: ImageBitmap;
    try { whole = await createImageBitmap(file); } catch { throw new Error(`${name} can't be opened here. Use a JPG or PNG.`); }
    const scale = Math.min(1, 2600 / Math.max(whole.width, whole.height));
    const image = scale < 1 ? await createImageBitmap(whole, { resizeWidth: Math.round(whole.width * scale), resizeHeight: Math.round(whole.height * scale), resizeQuality: "high" }) : whole;
    return { ...base, kind: "image", image, width: image.width, height: image.height, seconds: 0, still: thumb(image, image.width, image.height, 420), thumbs: [thumb(image, image.width, image.height)], close: () => image.close() };
  }
  const cannot = new Error(`This browser can't open ${name}. Save it as an MP4 (H.264) or MP3 and add it again.`);
  const long = new Error(`${name} is longer than 10 minutes. Trim it first.`);
  const m = await import("mediabunny");
  const input = new m.Input({ formats: m.ALL_FORMATS, source: new m.BlobSource(file) });
  try {
    if (!await input.canRead()) throw cannot;
    const track = await input.getPrimaryVideoTrack(), sound = await input.getPrimaryAudioTrack();
    const seen = track && await track.canDecode() ? track : null, heard = sound && await sound.canDecode() ? sound : null;
    if (!seen && (track || !heard)) throw cannot;
    const first = seen ? Math.max(0, await seen.getFirstTimestamp()) : 0;
    const seconds = await (seen ?? heard!).computeDuration() - first;
    if (!(seconds > 0.1)) throw cannot;
    if (seconds > longestVideo + 1) throw long;
    let buffer: AudioBuffer | null = null;
    if (heard) {
      const mix = new OfflineAudioContext(Math.min(2, await heard.getNumberOfChannels()), Math.ceil(seconds * rate), rate);
      for await (const part of new m.AudioBufferSink(heard).buffers(first, first + seconds)) {
        const at = part.timestamp - first, source = mix.createBufferSource();
        source.buffer = part.buffer;
        source.connect(mix.destination);
        source.start(Math.max(0, at), Math.max(0, -at));
      }
      buffer = await mix.startRendering();
    }
    const found = { ...base, seconds, first, buffer, peaks: buffer ? peaksOf(buffer) : [], close: () => input.dispose() };
    if (!seen) return { ...found, kind: "sound" };
    const [width, height] = [await seen.getDisplayWidth(), await seen.getDisplayHeight()];
    const high = 96, sink = new m.CanvasSink(seen, { width: Math.max(2, Math.round((width / height) * high)), height: high, fit: "fill", poolSize: 2 });
    const many = Math.min(40, Math.max(3, Math.ceil(seconds / 1.2))), thumbs: string[] = [];
    for await (const f of sink.canvasesAtTimestamps(Array.from({ length: many }, (_, i) => first + ((i + 0.3) / many) * seconds))) {
      thumbs.push(f ? thumb(f.canvas, f.canvas.width, f.canvas.height) : thumbs.at(-1) ?? "");
    }
    const large = await new m.CanvasSink(seen, { width: Math.max(2, Math.round((width / height) * 420)), height: 420, fit: "fill" }).getCanvas(first + seconds * 0.15);
    return { ...found, kind: "video", width, height, track: seen, thumbs, still: large ? thumb(large.canvas, large.canvas.width, large.canvas.height, 420) : thumbs[0] };
  } catch (error) {
    input.dispose();
    throw error === long ? long : cannot;
  }
}

function thumb(source: CanvasImageSource, width: number, height: number, high = 96) {
  const c = document.createElement("canvas");
  c.height = high; c.width = Math.max(1, Math.round((width / height) * high));
  c.getContext("2d")!.drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.7);
}

/** A recording we made, such as a new voice. */
export function soundMedia(data: Float32Array, hz: number, name: string, file: Blob, id = newId("m")): Media {
  const buffer = new AudioBuffer({ length: Math.max(1, data.length), numberOfChannels: 1, sampleRate: hz });
  buffer.copyToChannel(Float32Array.from(data), 0);
  return { id, name, kind: "sound", file, seconds: buffer.duration, width: 0, height: 0, first: 0, still: "", thumbs: [], peaks: peaksOf(buffer), buffer, close: () => {} };
}
