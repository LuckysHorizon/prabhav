import type { CanvasSink } from "mediabunny";
import { sourceAt, type Plan } from "../../lib/describe.ts";
import { stretch, trim } from "../../lib/revoice.ts";
import { original, type Clip, type Source } from "../revoice/video.ts";
import { ease, family, fps, type Film } from "../studio/film.ts";

const canvasOf = (width: number, height: number) => Object.assign(document.createElement("canvas"), { width, height });

/** Numbered stills on a few sheets, evenly through the video. */
export async function sheetsOf(source: Source, most: number) {
  const count = Math.min(most, Math.max(3, Math.ceil(source.seconds / 1.2)));
  // Cells have the shape of the video, so small signs and faces stay as large as they can.
  const upright = source.height > source.width, across = upright ? 4 : 3, wide = upright ? 270 : 400, high = Math.min(480, Math.round((wide * source.height) / source.width)), page = across * (upright ? 3 : 4);
  const times = Array.from({ length: count }, (_, i) => ((i + 0.5) * source.seconds) / count), sheets: string[] = [];
  let sheet: HTMLCanvasElement | null = null, n = 0;
  const put = () => { if (sheet) sheets.push(sheet.toDataURL("image/jpeg", 0.78)); };
  for await (const frame of source.sink.canvasesAtTimestamps(times.map((t) => source.first + t))) {
    const at = n % page, x = (at % across) * wide, y = Math.floor(at / across) * high;
    if (!at) { put(); sheet = canvasOf(across * wide, Math.ceil(Math.min(page, count - n) / across) * high); }
    const pen = sheet!.getContext("2d")!;
    if (frame) {
      const scale = Math.min(wide / source.width, high / source.height), w = source.width * scale, h = source.height * scale;
      pen.imageSmoothingQuality = "high";
      pen.drawImage(frame.canvas, x + (wide - w) / 2, y + (high - h) / 2, w, h);
    }
    pen.fillStyle = "#000"; pen.fillRect(x, y, 46, 34);
    pen.fillStyle = "#fff"; pen.font = "bold 25px sans-serif"; pen.textAlign = "center"; pen.textBaseline = "middle";
    pen.fillText(String(n + 1), x + 23, y + 18);
    n++;
  }
  put();
  return { sheets, times };
}

/** Three clear stills around one moment, and how bright each one is. */
export async function stillsAt(source: Source, at: number) {
  const end = Math.max(0, source.seconds - 0.05), times = [...new Set([at - 1.2, at, at + 1.2].map((t) => Math.min(end, Math.max(0, t))))];
  const stills: { image: string; at: number; light: number }[] = [], scale = Math.min(1, 720 / Math.max(source.width, source.height));
  let n = 0;
  for await (const frame of source.sink.canvasesAtTimestamps(times.map((t) => source.first + t))) {
    const when = times[n++];
    if (!frame) continue;
    const c = canvasOf(Math.round(source.width * scale), Math.round(source.height * scale)), pen = c.getContext("2d", { willReadFrequently: true })!;
    pen.drawImage(frame.canvas, 0, 0, c.width, c.height);
    const { data } = pen.getImageData(0, 0, c.width, c.height);
    let sum = 0, count = 0;
    for (let i = 0; i < data.length; i += 64) { sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11; count++; }
    stills.push({ image: c.toDataURL("image/jpeg", 0.82), at: when, light: Math.min(255, sum / count) });
  }
  return stills;
}

/** How long each description lasts once the quiet around it is gone. */
export const tidied = (clips: Clip[]): Clip[] => clips.map(({ sound, hz, backup }) => ({ backup, hz, sound: Float32Array.from(trim(sound, hz)) }));

/** The video with its descriptions. The picture waits wherever the plan says so. Every frame is drawn in this browser. */
export async function described(source: Source, clips: Clip[], plan: Plan): Promise<Film> {
  const rate = 48000, seconds = Math.ceil(plan.seconds * fps) / fps, { width, height } = source;
  let own: AudioBuffer | null = null;
  if (source.sound) {
    const whole = new OfflineAudioContext(2, Math.ceil(source.seconds * rate), rate);
    await original(source, whole, whole.destination);
    own = await whole.startRendering();
  }
  const mix = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate), edge = 0.012;
  if (own) {
    // Music and street sounds stay, a little quieter under the voice.
    const under = mix.createGain(), low = 0.28, soft = 0.18;
    under.connect(mix.destination);
    under.gain.setValueAtTime(1, 0);
    let free = 0;
    for (const { from, to } of plan.placed) {
      const down = Math.max(free, from - soft);
      under.gain.setValueAtTime(1, down);
      under.gain.linearRampToValueAtTime(low, Math.max(down + 0.01, from));
      under.gain.setValueAtTime(low, to);
      under.gain.linearRampToValueAtTime(1, to + soft);
      free = to + soft;
    }
    let from = 0, shift = 0;
    for (const { at, long } of [...plan.holds, { at: source.seconds, long: 0 }]) {
      const length = Math.min(at, own.duration) - from;
      if (length > 0.001) {
        const part = mix.createBufferSource(), door = mix.createGain(), start = from + shift, soften = Math.min(edge, length / 2);
        part.buffer = own;
        part.connect(door).connect(under);
        door.gain.setValueAtTime(from ? 0 : 1, start);
        if (from) door.gain.linearRampToValueAtTime(1, start + soften);
        door.gain.setValueAtTime(1, start + length - soften);
        door.gain.linearRampToValueAtTime(0, start + length);
        part.start(start, from, length);
      }
      from = Math.max(from, at);
      shift += long;
    }
  }
  clips.forEach(({ sound, hz }, i) => {
    const data = Float32Array.from(stretch(sound, plan.placed[i].speed, hz));
    if (!data.length) return;
    const buffer = mix.createBuffer(1, data.length, hz), voice = mix.createBufferSource();
    buffer.copyToChannel(data, 0);
    voice.buffer = buffer;
    voice.connect(mix.destination);
    voice.start(plan.placed[i].from);
  });
  const audio = await mix.startRendering();

  const latin = family("en-IN"), unit = Math.min(width, height) / 1080;
  await document.fonts.load(`600 34px ${latin}`);
  const last = source.first + source.seconds - 0.04;
  let frames: ReturnType<CanvasSink["canvasesAtTimestamps"]> | null = null, next = -1;
  async function picture(now: number) {
    const frame = Math.round(now * fps);
    if (!frames || next !== frame) {
      await frames?.return();
      const times = [];
      for (let f = frame; f / fps < seconds; f++) times.push(Math.min(last, source.first + Math.max(0, sourceAt(plan, f / fps))));
      frames = source.sink.canvasesAtTimestamps(times);
    }
    next = frame + 1;
    return (await frames.next()).value?.canvas;
  }
  const draw = async (canvas: HTMLCanvasElement, now: number) => {
    const p = canvas.getContext("2d", { alpha: false })!, frame = await picture(now);
    if (frame) p.drawImage(frame, 0, 0, width, height);
    // Says whose voice this is, for as long as it speaks.
    const on = plan.placed.find((s) => now >= s.from - 0.2 && now < s.to + 0.2);
    if (!on) return;
    p.globalAlpha = Math.min(ease((now - on.from + 0.2) / 0.2), ease((on.to + 0.2 - now) / 0.2));
    p.textBaseline = "middle"; p.textAlign = "left"; p.lineJoin = "round";
    p.font = `600 ${Math.round(34 * unit)}px ${latin}`;
    p.lineWidth = 7 * unit; p.strokeStyle = "rgb(12 13 28 / 0.88)"; p.strokeText("AI description", 48 * unit, 72 * unit);
    p.fillStyle = "#fff"; p.fillText("AI description", 48 * unit, 72 * unit);
    p.globalAlpha = 1;
  };
  return { width, height, seconds, poster: 0, audio, draw, done: () => { frames?.return(); frames = null; } };
}
