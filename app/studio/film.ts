import { drawings, languageCodes, languages, type Drawn, type Emotion, type Take } from "../../lib/types.ts";
import { level } from "../../lib/loud.ts";
import type { Sound } from "./sound.ts";

export type Shape = "tall" | "wide";
export type Shot = { take: Take; sound: Sound };
export type Film = { width: number; height: number; seconds: number; poster: number; audio: AudioBuffer; draw: (canvas: HTMLCanvasElement, at: number) => void | Promise<void>; done?: () => void };

const sizes = { tall: [1080, 1920], wide: [1920, 1080] } as const;
export const fps = 30;
const opening = 1.8, lead = 0.45, hold = 1.1, closing = 1.8;

/** The same idea as on the page: how the letters look shows how the line is said. */
export const look: Record<Emotion, { weight: number; size: number }> = {
  calm: { weight: 450, size: 1 }, cold: { weight: 420, size: 1 }, warm: { weight: 480, size: 1 }, joyful: { weight: 640, size: 1.06 },
  sad: { weight: 300, size: 0.96 }, angry: { weight: 760, size: 1.1 }, afraid: { weight: 330, size: 0.94 },
  unsure: { weight: 360, size: 0.96 }, whisper: { weight: 230, size: 0.88 }, shout: { weight: 800, size: 1.2 },
};

export function family(language: Drawn) {
  const style = getComputedStyle(document.documentElement);
  const name = drawings[language].font;
  return `${style.getPropertyValue(`--font-${name}`)}, ${style.getPropertyValue("--font-latin")}, sans-serif`;
}

type Row = { words: { text: string; x: number }[]; font: string; height: number; beat: number };

/** Breaks each beat into rows, and shrinks the type until the whole line fits. */
function layout(pen: CanvasRenderingContext2D, take: Take, width: number, height: number, start: number): Row[] {
  const face = family(take.language);
  for (let size = start; ; size *= 0.93) {
    const rows: Row[] = [];
    let widest = 0;
    take.beats.forEach((beat, n) => {
      const { weight, size: scale } = look[beat.emotion];
      const font = `${weight} ${Math.round(size * scale)}px ${face}`;
      pen.font = font;
      const gap = pen.measureText(" ").width;
      const words = beat.text.split(/\s+/).filter(Boolean).map((text) => ({ text, wide: pen.measureText(text).width }));
      widest = Math.max(widest, ...words.map((w) => w.wide));
      const fill = (limit: number) => {
        const lines: (typeof words)[] = [];
        let used = Infinity;
        for (const word of words) {
          if (used + word.wide > limit) { lines.push([]); used = 0; }
          lines[lines.length - 1].push(word);
          used += word.wide + gap;
        }
        return lines;
      };
      // Even rows read better than a full one with a single word under it.
      let lines = fill(width);
      for (let limit = width * 0.96; limit > width * 0.4; limit -= width * 0.04) {
        const next = fill(limit);
        if (next.length > lines.length) break;
        lines = next;
      }
      for (const line of lines) {
        let x = (width - line.reduce((sum, w) => sum + w.wide + gap, -gap)) / 2;
        rows.push({ font, beat: n, height: size * scale * 1.5, words: line.map((w) => { const at = x; x += w.wide + gap; return { text: w.text, x: at }; }) });
      }
    });
    if (size < 30 || (widest <= width && rows.reduce((sum, r) => sum + r.height, 0) <= height)) return rows;
  }
}

export function wrap(pen: CanvasRenderingContext2D, text: string, width: number, most: number) {
  const rows: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = rows.at(-1);
    if (last !== undefined && pen.measureText(`${last} ${word}`).width <= width) rows[rows.length - 1] = `${last} ${word}`;
    else rows.push(word);
  }
  return rows.length > most ? [...rows.slice(0, most - 1), `${rows[most - 1]}…`] : rows;
}

export const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** Puts the lines, their sound and the pictures on one timeline. Nothing leaves the browser. */
export async function plan({ title, shape, picture, shots, actor }: {
  title: string; shape: Shape; picture: ImageBitmap | null; shots: Shot[]; actor: boolean;
}): Promise<Film> {
  const [width, height] = sizes[shape];
  const rate = 48000;
  const decoder = new OfflineAudioContext(1, 1, rate);
  const sounds = await Promise.all(shots.map(async (s) => decoder.decodeAudioData(await s.sound.blob.arrayBuffer())));
  // Canvas text falls back to a plain font unless the right one has loaded.
  await Promise.all(shots.flatMap(({ take }) => take.beats.map((b) => document.fonts.load(`${look[b.emotion].weight} 80px ${family(take.language)}`, b.text)))
    .concat(document.fonts.load(`500 40px ${family("en-IN")}`), title ? languageCodes.map((l) => document.fonts.load(`500 90px ${family(l)}`, title)) : []));

  let at = title ? opening : 0.3;
  const timeline = shots.map((shot, i) => {
    const start = at, voice = at + lead, end = voice + sounds[i].duration + hold;
    at = end;
    return { ...shot, start, voice, end };
  });
  const last = at, seconds = at + closing;

  const mix = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  timeline.forEach((s, i) => { const source = mix.createBufferSource(); source.buffer = sounds[i]; source.connect(mix.destination); source.start(s.voice); });
  const audio = await mix.startRendering();
  // How loud the voice is in each frame. The light behind the words follows it.
  const wave = audio.getChannelData(0), loud: number[] = [];
  for (let f = 0, level = 0; f < seconds * fps; f++) {
    let sum = 0;
    const from = Math.floor((f / fps) * rate), to = Math.min(from + rate / fps, wave.length);
    for (let i = from; i < to; i++) sum += wave[i] ** 2;
    level = level * 0.72 + Math.min(1, Math.sqrt(sum / Math.max(1, to - from)) * 5) * 0.28;
    loud.push(level);
  }

  const side = width * 0.075, room = width - side * 2, small = Math.round(Math.min(width, height) * 0.03);
  const latin = family("en-IN");
  const every = `${["en-IN" as const, ...languageCodes].map((l) => family(l).split(",")[0]).join(", ")}, sans-serif`;
  const pen = document.createElement("canvas").getContext("2d")!;
  const rows = shots.map((s) => layout(pen, s.take, room, height * (shape === "tall" ? 0.42 : 0.46), shape === "tall" ? 146 : 140));

  const draw = (canvas: HTMLCanvasElement, now: number) => {
    const p = canvas.getContext("2d", { alpha: false })!;
    const level = loud[Math.min(loud.length - 1, Math.max(0, Math.floor(now * fps)))] ?? 0;
    p.globalAlpha = 1;
    p.fillStyle = "#14162a";
    p.fillRect(0, 0, width, height);
    if (picture) {
      const scale = Math.max(width / picture.width, height / picture.height) * (1.02 + 0.05 * (now / seconds));
      const w = picture.width * scale, h = picture.height * scale;
      p.drawImage(picture, (width - w) / 2, (height - h) / 2, w, h);
      p.fillStyle = "rgb(12 13 28 / 0.68)";
      p.fillRect(0, 0, width, height);
    }
    // A saffron light at the foot of the frame, breathing with the voice.
    const reach = Math.max(width, height) * (0.55 + level * 0.16);
    const light = p.createRadialGradient(width / 2, height * 1.12, 0, width / 2, height * 1.12, reach);
    light.addColorStop(0, `rgb(255 122 26 / ${0.5 + level * 0.4})`);
    light.addColorStop(0.5, `rgb(120 80 190 / ${0.2 + level * 0.12})`);
    light.addColorStop(1, "rgb(20 22 42 / 0)");
    p.fillStyle = light;
    p.fillRect(0, 0, width, height);
    p.textBaseline = "middle";

    const centred = (text: string, y: number, font: string, alpha: number, colour = "#ffffff") => {
      p.font = font; p.globalAlpha = alpha; p.fillStyle = colour; p.textAlign = "center"; p.fillText(text, width / 2, y);
    };
    if (title && now < opening) {
      const alpha = ease(now / 0.5) * ease((opening - now) / 0.4);
      const size = shape === "tall" ? 96 : 112;
      p.font = `560 ${size}px ${every}`;
      const lines = wrap(p, title, room, 3);
      lines.forEach((t, i) => centred(t, height / 2 + (i - (lines.length - 1) / 2) * size * 1.35, `560 ${size}px ${every}`, alpha));
    }

    timeline.forEach((shot, n) => {
      if (now < shot.start || now >= shot.end) return;
      const alpha = ease((now - shot.start) / 0.3) * ease((shot.end - now) / 0.35);
      const said = shot.sound.times.findLastIndex((t) => t <= now - shot.voice + 0.05);
      const tall = rows[n].reduce((sum, r) => sum + r.height, 0);
      let y = height * 0.45 - tall / 2;
      if (shots.length > 1) centred(languages[shot.take.language].own, y - small * 2.4, `500 ${small * 1.15}px ${family(shot.take.language)}`, alpha * 0.85, "#ffc79e");
      p.textAlign = "left";
      for (const row of rows[n]) {
        // Each beat arrives as it is spoken. Earlier ones stay, a little quieter.
        const since = row.beat <= said ? now - shot.voice - shot.sound.times[row.beat] : -1;
        p.globalAlpha = alpha * (since < 0 ? 0 : ease(since / 0.22) * (row.beat === said ? 1 : 0.72));
        p.fillStyle = "#ffffff";
        p.font = row.font;
        const rise = (1 - ease(since / 0.3)) * 18;
        for (const word of row.words) p.fillText(word.text, side + word.x, y + row.height / 2 + rise);
        y += row.height;
      }
      if (shot.take.language !== "en-IN" && shot.take.meaning) {
        const size = Math.round(small * 1.5);
        p.font = `400 ${size}px ${latin}`;
        wrap(p, shot.take.meaning, room * (shape === "tall" ? 1 : 0.8), 4).forEach((t, i) =>
          centred(t, y + size * (1.6 + i * 1.4), `400 ${size}px ${latin}`, alpha * ease((now - shot.voice) / 0.5) * 0.9, "#e4e7ff"));
      }
    });

    if (now >= last) {
      const alpha = ease((now - last) / 0.5);
      centred("Prabhav", height / 2, `750 ${small * 3}px ${latin}`, alpha);
      centred("Written and voiced with Sarvam AI", height / 2 + small * 3.2, `400 ${small * 1.1}px ${latin}`, alpha * 0.9, "#e4e7ff");
    } else {
      // Always on screen, so a clip shared without context is still honest.
      centred(actor ? "AI copy of an actor’s voice, used with permission" : "AI voice", height - small * 2.8, `500 ${small * 1.2}px ${latin}`, 0.92);
    }
    p.globalAlpha = 1;
  };
  const first = timeline[0];
  return { width, height, seconds, poster: Math.max(first.voice + 0.6, first.end - hold), audio, draw };
}

/** Makes the video file in the browser. MP4 where the browser can, otherwise WebM. */
/** YouTube asks for 8 Mbps at 1080p and 30 frames. A little over that keeps edges clean after an app squeezes it again. */
const rateOf = (width: number, height: number) => Math.round(Math.max(4e6, Math.min(24e6, 10e6 * (width * height) / (1920 * 1080))));

export async function shoot(film: Film, canvas: HTMLCanvasElement, onProgress: (part: number) => void, signal: AbortSignal) {
  const m = await import("mediabunny");
  const { width, height } = film;
  let kind: "mp4" | "webm" = "mp4";
  let video = await m.getFirstEncodableVideoCodec(["avc"], { width, height });
  let sound = await m.getFirstEncodableAudioCodec(["aac"]);
  if (!video || !sound) {
    kind = "webm";
    video = await m.getFirstEncodableVideoCodec(["vp9", "vp8"], { width, height });
    sound = await m.getFirstEncodableAudioCodec(["opus"]);
  }
  if (!video || !sound) throw new Error("This browser can't make videos. Try the latest Chrome, Edge or Safari.");

  const target = new m.BufferTarget();
  const output = new m.Output({ format: kind === "mp4" ? new m.Mp4OutputFormat({ fastStart: "in-memory" }) : new m.WebMOutputFormat(), target });
  try {
    const frames = new m.CanvasSource(canvas, { codec: video, quality: new m.Quality({ bitrate: rateOf(width, height) }), keyFrameInterval: 2 });
    const track = new m.AudioBufferSource({ codec: sound, quality: new m.Quality({ bitrate: 192e3 }) });
    output.addVideoTrack(frames, { frameRate: fps });
    output.addAudioTrack(track);
    await output.start();
    const { audio } = film;
    await level(Array.from({ length: audio.numberOfChannels }, (_, n) => audio.getChannelData(n)), audio.sampleRate, () => new Promise((r) => setTimeout(r)));
    if (signal.aborted) throw new DOMException("Stopped", "AbortError");
    await track.add(audio);
    track.close();
    const total = Math.floor(film.seconds * fps);
    for (let i = 0; i < total; i++) {
      if (signal.aborted) throw new DOMException("Stopped", "AbortError");
      await film.draw(canvas, i / fps);
      await frames.add(i / fps, 1 / fps);
      if (i % 10 === 0) { onProgress(i / total); await new Promise((r) => setTimeout(r)); }
    }
    frames.close();
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  } finally {
    film.done?.();
  }
  return { blob: new Blob([target.buffer!], { type: `video/${kind}` }), kind };
}
