import type { CanvasSink, InputAudioTrack } from "mediabunny";
import { fit, longest, stretch, type Placed, type Said, type Spoken } from "../../lib/revoice.ts";
import { captions } from "../../lib/templates.ts";
import type { Language } from "../../lib/types.ts";
import { ease, family, fps, look, type Film } from "../studio/film.ts";
import { wavOf } from "../studio/record.ts";
import { whole } from "../studio/whole.ts";

/** A video, opened in this browser. The file itself is never sent anywhere. */
export type Source = {
  name: string; url: string; width: number; height: number; seconds: number; first: number;
  sink: CanvasSink; sound: InputAudioTrack | null; close: () => void;
};

export async function openVideo(file: File): Promise<Source> {
  const m = await import("mediabunny");
  const input = new m.Input({ formats: m.ALL_FORMATS, source: new m.BlobSource(file) });
  const cannot = new Error(`This browser can't open ${file.name}. Save it as an MP4 (H.264) and add it again.`);
  const long = new Error(`This video is longer than ${longest} seconds. Trim it and add it again.`);
  try {
    if (!await input.canRead()) throw cannot;
    const track = await input.getPrimaryVideoTrack();
    if (!track || !await track.canDecode()) throw cannot;
    const first = Math.max(0, await track.getFirstTimestamp()), seconds = await track.computeDuration() - first;
    if (!(seconds > 0.5)) throw cannot;
    if (seconds > longest + 0.5) throw long;
    const [wide, high] = [await track.getDisplayWidth(), await track.getDisplayHeight()];
    // Up to full HD in either direction. Video encoders need even sizes.
    const scale = Math.min(1, 1920 / Math.max(wide, high), 1080 / Math.min(wide, high));
    const [width, height] = [wide, high].map((n) => Math.max(2, Math.round((n * scale) / 2) * 2));
    const sound = await input.getPrimaryAudioTrack();
    const url = URL.createObjectURL(file);
    return {
      name: file.name, url, width, height, seconds: Math.min(seconds, longest), first,
      sink: new m.CanvasSink(track, { width, height, fit: "fill", poolSize: 3 }),
      sound: sound && await sound.canDecode() ? sound : null,
      close() { input.dispose(); URL.revokeObjectURL(url); },
    };
  } catch (error) {
    input.dispose();
    throw error === long ? long : cannot;
  }
}

/** Plays the video's own sound into a mix, at its place in time. */
export async function original({ sound, first, seconds }: Source, mix: OfflineAudioContext, into: AudioNode) {
  if (!sound) return;
  const source = mix.createBufferSource();
  source.buffer = await whole(sound, first, seconds);
  source.connect(into);
  source.start();
}

/** Only the sound of the video, small enough to send. Null when it is silent. */
export async function soundOf(source: Source): Promise<Blob | null> {
  if (!source.sound) return null;
  const hz = 16000, mix = new OfflineAudioContext(1, Math.ceil(source.seconds * hz), hz);
  await original(source, mix, mix.destination);
  const data = (await mix.startRendering()).getChannelData(0);
  return data.some((v) => Math.abs(v) > 0.004) ? wavOf(data, hz) : null;
}

export type Clip = { backup?: boolean; sound: Float32Array; hz: number };
export type Under = "between" | "under" | "off";
export type Recasting = Film & { placed: Placed[]; cues: { from: number; to: number; text: string }[] };

/** Cuts one recording into its lines. */
export async function clipsOf(wav: Blob, spans: { from: number; to: number }[]): Promise<Clip[]> {
  const hz = 24000;
  const whole = (await new OfflineAudioContext(1, 1, hz).decodeAudioData(await wav.arrayBuffer())).getChannelData(0);
  return spans.map(({ from, to }) => ({ hz, sound: whole.slice(Math.round(from * hz), Math.round(to * hz)) }));
}

/** The video with its new voice. Every frame is drawn in this browser. */
export async function recast({ source, said, lines, clips, language, captioned, under }: {
  source: Source; said: Said[]; lines: Spoken[]; clips: Clip[]; language: Language; captioned: boolean; under: Under;
}): Promise<Recasting> {
  const rate = 48000, face = family(language), latin = family("en-IN");
  const { sounds, placed } = fit(said, clips, source.seconds);
  // The last picture stays a moment longer when the last line needs it.
  const seconds = Math.ceil(Math.max(source.seconds, (placed.at(-1)?.to ?? 0) + 0.3) * fps) / fps;

  const mix = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  if (under !== "off") {
    const level = mix.createGain(), low = under === "under" ? 0.14 : 0, high = under === "under" ? 0.14 : 1, soft = 0.12;
    level.connect(mix.destination);
    level.gain.setValueAtTime(high, 0);
    // One quiet stretch for each run of lines that nearly touch, so the sound doesn't flicker between them.
    const quiet: { from: number; to: number }[] = [];
    said.forEach((s, i) => {
      const from = Math.max(0, Math.min(s.from, placed[i].from) - 0.15), to = Math.max(s.to, placed[i].to) + 0.2;
      const before = quiet.at(-1);
      if (before && from - before.to < 0.6) before.to = Math.max(before.to, to); else quiet.push({ from, to });
    });
    if (low !== high) for (const { from, to } of quiet) {
      level.gain.setValueAtTime(high, Math.max(0, from - soft));
      level.gain.linearRampToValueAtTime(low, Math.max(0.001, from));
      level.gain.setValueAtTime(low, to);
      level.gain.linearRampToValueAtTime(high, to + soft);
    }
    await original(source, mix, level);
  }
  sounds.forEach((sound, i) => {
    const { hz } = clips[i], data = Float32Array.from(stretch(sound, placed[i].speed, hz)), edge = Math.min(data.length >> 1, Math.round(hz * 0.008));
    for (let n = 0; n < edge; n++) { data[n] *= n / edge; data[data.length - 1 - n] *= n / edge; }
    if (!data.length) return;
    const buffer = mix.createBuffer(1, data.length, hz);
    buffer.copyToChannel(data, 0);
    const voice = mix.createBufferSource();
    voice.buffer = buffer;
    voice.connect(mix.destination);
    voice.start(placed[i].from);
  });
  const audio = await mix.startRendering();

  const { width, height } = source, unit = Math.min(width, height) / 1080, upright = height > width;
  const weight = (i: number) => Math.max(560, look[lines[i].emotion].weight);
  await Promise.all([
    ...lines.map((l, i) => document.fonts.load(`${weight(i)} 90px ${face}`, l.text)),
    document.fonts.load(`600 34px ${latin}`),
  ]);
  const pen = document.createElement("canvas").getContext("2d")!;
  const rows = lines.flatMap((line, i) => captions(line.text, upright ? 18 : 30).map((row) => {
    let size = (upright ? 92 : 62) * unit;
    for (; ; size *= 0.94) {
      pen.font = `${weight(i)} ${Math.round(size)}px ${face}`;
      if (size < 20 * unit || pen.measureText(row.text).width <= width * 0.86) break;
    }
    const long = placed[i].to - placed[i].from;
    return { text: row.text, font: pen.font, size, start: placed[i].from + row.from * long, end: placed[i].from + row.to * long };
  }));

  // Going through the video in order is far faster than jumping to each frame.
  let frames: ReturnType<CanvasSink["canvasesAtTimestamps"]> | null = null, next = -1;
  const lastFrame = source.first + source.seconds - 0.04;
  async function picture(at: number) {
    const frame = Math.round(at * fps);
    if (!frames || next !== frame) {
      await frames?.return();
      const times = [];
      for (let f = frame; f / fps < seconds; f++) times.push(Math.min(lastFrame, source.first + f / fps));
      frames = source.sink.canvasesAtTimestamps(times);
    }
    next = frame + 1;
    return (await frames.next()).value?.canvas;
  }

  const draw = async (canvas: HTMLCanvasElement, now: number) => {
    const p = canvas.getContext("2d", { alpha: false })!;
    const frame = await picture(now);
    if (frame) p.drawImage(frame, 0, 0, width, height);
    p.textBaseline = "middle";
    p.lineJoin = "round";
    const outlined = (text: string, x: number, y: number, line: number) => {
      p.lineWidth = line; p.strokeStyle = "rgb(12 13 28 / 0.88)"; p.strokeText(text, x, y);
      p.fillStyle = "#fff"; p.fillText(text, x, y);
    };
    const row = captioned ? rows.findLast((r) => r.start <= now + 0.03 && now < r.end + 0.35) : undefined;
    if (row) {
      const grow = 0.94 + 0.06 * ease((now - row.start) / 0.12);
      p.save();
      p.translate(width / 2, height * (upright ? 0.72 : 0.86));
      p.scale(grow, grow);
      p.textAlign = "center";
      p.font = row.font;
      outlined(row.text, 0, 0, row.size * 0.16);
      p.restore();
    }
    // Always on screen, so a video shared without context is still honest.
    p.textAlign = "left";
    p.font = `600 ${Math.round(34 * unit)}px ${latin}`;
    outlined("AI voice", 48 * unit, 72 * unit, 7 * unit);
  };
  return { width, height, seconds, poster: 0, audio, draw, placed, cues: rows.map((r, i) => ({ from: r.start, to: Math.max(r.start + 0.1, Math.min(r.end + 0.35, rows[i + 1]?.start ?? seconds)), text: r.text })), done: () => { frames?.return(); frames = null; } };
}
