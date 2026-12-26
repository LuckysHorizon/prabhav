import { captions, cut, type Pick, type Shot, type Slot } from "../../lib/templates.ts";
import type { Emotion, Take } from "../../lib/types.ts";
import { ease, family, fps, look, wrap, type Film } from "../studio/film.ts";
import type { Sound } from "../studio/sound.ts";
import { high, tall, type Clip } from "./clips.ts";
import { whole } from "../studio/whole.ts";

export type Cut = { slots: Slot[]; take: Take; sound: Sound; picks: Pick[][]; screens: string[]; clips: Clip[]; captioned: boolean; natural: boolean };
export type Edited = Film & { shots: Shot[]; cues: { from: number; to: number; text: string }[] };

const rate = 48000, tail = 0.9;

/** Lays clips, voice and words on one timeline. Every frame is drawn in this browser. */
export async function edit({ slots, take, sound, picks, screens, clips, captioned, natural }: Cut): Promise<Edited> {
  const face = family(take.language), latin = family("en-IN");
  const decoder = new OfflineAudioContext(1, 1, rate);
  const voice = await decoder.decodeAudioData(await sound.blob.arrayBuffer());
  await Promise.all([
    ...take.beats.map((b) => document.fonts.load(`${weight(b.emotion)} 90px ${face}`, b.text)),
    ...screens.filter(Boolean).map((s) => document.fonts.load(`700 80px ${face}`, s)),
    document.fonts.load(`600 34px ${latin}`),
  ]);

  // Where the voice is speaking, so captions wait in its pauses.
  const wave = voice.getChannelData(0), step = rate / fps, talking: number[] = [0];
  for (let f = 0; f * step < wave.length; f++) {
    let sum = 0;
    const to = Math.min((f + 1) * step, wave.length);
    for (let i = f * step; i < to; i++) sum += wave[i] ** 2;
    talking.push(talking[f] + (Math.sqrt(sum / step) > 0.006 ? 1 : 0));
  }
  const spoken = (at: number) => talking[Math.min(talking.length - 1, Math.max(0, Math.round(at * fps)))];

  const seconds = Math.ceil((voice.duration + tail) * fps) / fps;
  const shots = cut(slots, sound.times, seconds, picks, clips.map((c) => c.footage));

  const mix = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  const speaker = mix.createBufferSource();
  speaker.buffer = voice;
  speaker.connect(mix.destination);
  speaker.start();
  if (natural) {
    for (const shot of shots) {
      const video = clips[shot.clip].video;
      if (!video?.sound) continue;
      const level = mix.createGain();
      // Quiet enough to sit under the voice, with soft edges so a cut never clicks.
      level.gain.setValueAtTime(0, shot.start);
      level.gain.linearRampToValueAtTime(0.16, Math.min(shot.start + 0.08, shot.end));
      level.gain.setValueAtTime(0.16, Math.max(shot.start + 0.08, shot.end - 0.08));
      level.gain.linearRampToValueAtTime(0, shot.end);
      level.connect(mix.destination);
      const from = video.first + shot.from, length = (shot.end - shot.start) * shot.speed;
      const source = mix.createBufferSource();
      source.buffer = await whole(video.sound, from, length);
      source.playbackRate.value = shot.speed;
      source.connect(level);
      source.start(shot.start);
    }
  }
  const audio = await mix.startRendering();

  const pen = document.createElement("canvas").getContext("2d")!;
  const fit = (text: string, w: number, size: number, room: number) => {
    for (;; size *= 0.94) {
      pen.font = `${w} ${Math.round(size)}px ${face}`;
      if (size < 36 || pen.measureText(text).width <= room) return { font: pen.font, size };
    }
  };
  const said = take.beats.flatMap((beat, part) => {
    const a = spoken(sound.times[part]), b = spoken(sound.times[part + 1] ?? voice.duration);
    return captions(beat.text).map((row) => {
      const at = (share: number) => { const goal = a + share * (b - a); return Math.max(0, talking.findIndex((t) => t > goal) - 1) / fps; };
      return { text: row.text.replace(/\.{3}|…/g, "").trim() || row.text, start: row.from ? at(row.from) : sound.times[part], ...fit(row.text, weight(beat.emotion), 104 * look[beat.emotion].size, tall * 0.84) };
    });
  });
  const cards = screens.map((text) => {
    if (!text.trim()) return null;
    const size = 82;
    pen.font = `700 ${size}px ${face}`;
    const rows = wrap(pen, text.trim(), tall * 0.76, 3);
    return { size, rows: rows.map((row) => ({ row, width: pen.measureText(row).width })) };
  });

  // Going through a clip in order is far faster than jumping to each frame.
  let current: { shot: number; next: number; frames: AsyncGenerator<{ canvas: HTMLCanvasElement | OffscreenCanvas } | null, void, unknown> } | null = null;
  const inside = (shot: Shot, at: number) => {
    const { footage, video } = clips[shot.clip];
    return video!.first + Math.min(Math.max(0, footage.seconds - 0.04), shot.from + (at - shot.start) * shot.speed);
  };
  async function picture(n: number, at: number) {
    const shot = shots[n], sink = clips[shot.clip].video!.sink, frame = Math.round(at * fps);
    if (current?.shot !== n || current.next !== frame) {
      await current?.frames.return();
      const times = [];
      for (let f = frame; f / fps < shot.end; f++) times.push(inside(shot, f / fps));
      current = { shot: n, next: frame, frames: sink.canvasesAtTimestamps(times) };
    }
    current.next++;
    return (await current.frames.next()).value?.canvas;
  }

  const draw = async (canvas: HTMLCanvasElement, now: number) => {
    const p = canvas.getContext("2d", { alpha: false })!;
    const n = Math.max(0, shots.findLastIndex((s) => s.start <= now + 0.001)), shot = shots[n];
    const { image } = clips[shot.clip];
    if (image) {
      const zoom = 1 + 0.08 * ((now - shot.start) / Math.max(1, shot.end - shot.start));
      const scale = Math.max(tall / image.width, high / image.height) * zoom;
      p.drawImage(image, (tall - image.width * scale) / 2, (high - image.height * scale) / 2, image.width * scale, image.height * scale);
    } else {
      const frame = await picture(n, now);
      if (frame) p.drawImage(frame, 0, 0, tall, high);
    }
    const shade = p.createLinearGradient(0, high * 0.5, 0, high);
    shade.addColorStop(0, "rgb(12 13 28 / 0)");
    shade.addColorStop(0.4, "rgb(12 13 28 / 0.42)");
    shade.addColorStop(1, "rgb(12 13 28 / 0.5)");
    p.fillStyle = shade;
    p.fillRect(0, high * 0.5, tall, high * 0.5);
    p.textBaseline = "middle";
    p.lineJoin = "round";
    const outlined = (text: string, x: number, y: number, line: number) => {
      p.lineWidth = line; p.strokeStyle = "rgb(12 13 28 / 0.88)"; p.strokeText(text, x, y);
      p.fillStyle = "#fff"; p.fillText(text, x, y);
    };

    const card = cards[shot.part];
    if (card) {
      const since = now - (shot.part ? sound.times[shot.part] : 0);
      const arrive = shot.part === 0 && since < 0.3 ? 1 : ease(since / 0.22);
      const row = card.size * 1.5;
      p.textAlign = "center";
      p.globalAlpha = arrive;
      card.rows.forEach(({ row: text, width }, i) => {
        const y = high * 0.17 + i * (row + 8) + (1 - arrive) * 24;
        p.fillStyle = "#ff7a1a";
        p.beginPath();
        p.roundRect((tall - width) / 2 - 34, y, width + 68, row, 26);
        p.fill();
        p.fillStyle = "#1e2033";
        p.font = `700 ${card.size}px ${face}`;
        p.fillText(text, tall / 2, y + row / 2 + 4);
      });
      p.globalAlpha = 1;
    }
    const line = captioned && now < voice.duration + 0.4 ? said.findLast((s) => s.start <= now + 0.03) : undefined;
    if (line) {
      const grow = 0.92 + 0.08 * ease((now - line.start) / 0.12);
      p.save();
      p.translate(tall / 2, high * 0.67);
      p.scale(grow, grow);
      p.textAlign = "center";
      p.font = line.font;
      outlined(line.text, 0, 0, line.size * 0.16);
      p.restore();
    }
    // Always on screen, so a Short shared without context is still honest.
    p.textAlign = "left";
    p.font = `600 34px ${latin}`;
    outlined("AI voice", 56, 92, 7);
  };
  return { width: tall, height: high, seconds, poster: Math.min(1, seconds / 4), audio, draw, shots, cues: said.map((s, i) => ({ from: s.start, to: Math.max(s.start + 0.1, Math.min(said[i + 1]?.start ?? Infinity, voice.duration + 0.4)), text: s.text })), done: () => { current?.frames.return(); current = null; } };
}

const weight = (emotion: Emotion) => Math.max(560, look[emotion].weight);
