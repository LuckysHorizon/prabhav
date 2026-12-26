import type { WrappedCanvas } from "mediabunny";
import { clipAt, duration, lengthOf, placeAt, shown, sizes, starts, styleFor, type Clip, type Join, type Layer, type Place, type Project, type Text } from "../../lib/editor.ts";
import { stretch } from "../../lib/revoice.ts";
import { leftward } from "../../lib/types.ts";
import { chosen } from "../looks/fonts.ts";
import { fontOf, letters } from "../looks/letters.ts";
import { person } from "../looks/person.ts";
import { drawGrade, drawJoin, joinTime, styles, type Box } from "../looks/looks.ts";
import { ease, family, fps, type Film } from "../studio/film.ts";
import { rate, type Media } from "./media.ts";

export type Library = Map<string, Media>;
export type Boxes = Record<string, Box & { turn: number }>;
type Pen = CanvasRenderingContext2D;

/** Goes through one clip's frames in order, and jumps only when it has to. */
class Reader {
  private frames: AsyncGenerator<WrappedCanvas, void, unknown> | null = null;
  private now: WrappedCanvas | null = null;
  private next: WrappedCanvas | null = null;
  private sink;
  constructor(private media: Media, sinks: typeof import("mediabunny")) {
    const scale = Math.min(1, 1920 / Math.max(media.width, media.height));
    const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
    this.sink = new sinks.CanvasSink(media.track!, { width: even(media.width), height: even(media.height), fit: "fill", poolSize: 5 });
  }
  /** One read at a time, since a clip can be made ready while another is on screen. */
  private turn: Promise<unknown> = Promise.resolve();
  at(seconds: number) {
    const mine = this.turn.then(() => this.read(seconds));
    this.turn = mine.catch(() => {});
    return mine;
  }
  warm(seconds: number) { if (!this.frames) this.at(seconds).catch(() => {}); }
  private async read(seconds: number) {
    const { first, seconds: long } = this.media, t = first + Math.min(Math.max(0, seconds), Math.max(0, long - 0.04));
    if (!this.frames || !this.now || t < this.now.timestamp - 0.001 || t > this.now.timestamp + 1.2) {
      await this.frames?.return();
      this.frames = this.sink.canvases(t);
      this.now = (await this.frames.next()).value ?? this.now;
      this.next = (await this.frames.next()).value ?? null;
    }
    while (this.next && this.next.timestamp <= t + 0.001) { this.now = this.next; this.next = (await this.frames.next()).value ?? null; }
    return this.now?.canvas ?? null;
  }
  close() { this.turn = this.turn.then(() => { this.frames?.return(); this.frames = null; this.now = this.next = null; }); }
}

const canvas = () => document.createElement("canvas");

/** Draws any moment of a project. The preview and the finished file both come from here. */
export class Stage {
  private readers = new Map<string, Reader>();
  private a = canvas(); private b = canvas(); private whole = canvas(); private tiny = canvas();
  /** Where the speaker's head was when each line began, so its words don't move about with them. */
  private heads = new Map<string, number>();
  constructor(private library: Library) {}

  private async reader(id: string, media: Media) {
    const sinks = await import("mediabunny");
    let reader = this.readers.get(id);
    if (!reader) this.readers.set(id, reader = new Reader(media, sinks));
    return reader;
  }

  /** Starting a clip takes time, so the next ones are made ready before they show, and finished ones are let go. */
  private async prepare(clips: Clip[], begins: number[], now: number) {
    for (const [n, c] of clips.entries()) {
      const media = this.library.get(c.media), soon = begins[n] - now, over = now - begins[n] - lengthOf(c);
      if (over > 1.5 || soon > 3) { this.readers.get(c.id)?.close(); this.readers.delete(c.id); }
      else if (media?.track && soon > 0 && soon < 1.6) (await this.reader(c.id, media)).warm(c.from);
    }
  }

  private async picture(item: Clip | Layer, inside: number) {
    const media = this.library.get(item.media);
    if (!media) return null;
    if (media.image) return { source: media.image as CanvasImageSource, width: media.width, height: media.height };
    if (!media.track) return null;
    const source = await (await this.reader(item.id, media)).at(item.from + inside * item.speed);
    return source && { source: source as CanvasImageSource, width: media.width, height: media.height };
  }

  /** Paints one shot over a whole frame: its colour, its own movement, then where it was put. */
  private async shot(into: HTMLCanvasElement, clip: Clip, inside: number, w: number, h: number, scale: number) {
    const picture = await this.picture(clip, inside);
    fit(into, w * scale, h * scale);
    const p = into.getContext("2d")!;
    p.setTransform(1, 0, 0, 1, 0, 0);
    p.globalAlpha = 1; p.globalCompositeOperation = "source-over";
    p.fillStyle = "#14162a"; p.fillRect(0, 0, into.width, into.height);
    p.setTransform(scale, 0, 0, scale, 0, 0);
    if (!picture) return;
    const { source, width, height } = picture, cover = Math.max(w / width, h / height), inFrame = Math.min(w / width, h / height);
    if (clip.whole && cover > inFrame * 1.02) {
      // A soft copy of the picture fills the space around it.
      fit(this.tiny, 24, 24);
      this.tiny.getContext("2d")!.drawImage(source, 0, 0, 24, 24);
      p.imageSmoothingQuality = "high"; p.globalAlpha = 0.55; p.drawImage(this.tiny, -w * 0.1, -h * 0.1, w * 1.2, h * 1.2); p.globalAlpha = 1;
    }
    const place = placeAt(clip, inside), size = clip.whole ? inFrame : cover;
    p.save();
    p.globalAlpha = place.fade;
    p.translate(w / 2 + place.x * w, h / 2 + place.y * h);
    p.rotate((place.turn * Math.PI) / 180);
    move(p, clip.motion, inside, lengthOf(clip), w);
    p.scale(place.scale, place.scale);
    p.drawImage(source, (-width * size) / 2, (-height * size) / 2, width * size, height * size);
    p.restore();
    if (clip.grade !== "none") drawGrade(p, clip.grade, w, h);
  }

  async draw(screen: HTMLCanvasElement, all: Project, now: number, picked?: string): Promise<Boxes> {
    const project = shown(all), [w, h] = sizes[project.shape], scale = screen.width / w, boxes: Boxes = {};
    const { clips } = project, begins = starts(clips), end = duration(all);
    let base = this.a;
    if (clips.length) {
      const n = clipAt(project, now), clip = clips[n], inside = Math.max(0, now - begins[n]);
      const kind = joinOf(project, clip), long = Math.min(joinTime[kind], lengthOf(clip) / 2);
      await this.shot(this.b, clip, inside, w, h, scale);
      base = this.b;
      this.prepare(clips, begins, now).catch(() => {});
      if (n > 0 && long && inside < long) {
        await this.shot(this.a, clips[n - 1], lengthOf(clips[n - 1]) + inside, w, h, scale);
        fit(this.whole, screen.width, screen.height);
        const p = this.whole.getContext("2d")!;
        p.setTransform(scale, 0, 0, scale, 0, 0);
        drawJoin(p, kind, this.a, this.b, inside / long, w, h);
        base = this.whole;
      }
      if (picked === clip.id) { const at = placeAt(clip, inside); boxes[clip.id] = { x: at.x * w + (w - w * at.scale) / 2, y: at.y * h + (h - h * at.scale) / 2, width: w * at.scale, height: h * at.scale, turn: at.turn }; }
    } else { fit(base, screen.width, screen.height); const p = base.getContext("2d")!; p.setTransform(1, 0, 0, 1, 0, 0); p.fillStyle = "#14162a"; p.fillRect(0, 0, base.width, base.height); }

    const styleOf = (t: Text) => { const s = styleFor(project, t); return s.letters ? { behind: false, title: letters[s.letters].draw, caption: letters[s.letters].draw } : styles[s.look]; };
    const showing = project.texts.filter((t) => now >= t.start && now < t.start + t.length && t.text.trim());
    // A giant title and giant captions would land on each other, so the title goes first.
    const giant = showing.some((t) => t.role === "title" && styleOf(t).behind), texts = showing.filter((t) => !(giant && t.role === "caption" && styleOf(t).behind));
    const under = base.getContext("2d")!;
    under.setTransform(scale, 0, 0, scale, 0, 0);
    if (clips.length) styles[project.look].dress?.(under, w, h, end ? now / end : 0, texts.some((t) => !styleFor(project, t).letters));
    const people = texts.some((t) => styleOf(t).behind) && clips.length ? await person(base) : null;
    if (people) for (const t of texts) if (!this.heads.has(t.id)) this.heads.set(t.id, people.head);
    // A head that touches the top leaves no room above it, so the words come to the front.
    const above = people && texts.every((t) => (this.heads.get(t.id) ?? 1) > 0.13);

    const p = screen.getContext("2d", { alpha: false })!;
    p.setTransform(1, 0, 0, 1, 0, 0); p.globalAlpha = 1; p.globalCompositeOperation = "source-over";
    p.drawImage(base, 0, 0, screen.width, screen.height);
    p.setTransform(scale, 0, 0, scale, 0, 0);
    p.textBaseline = "middle";
    const write = (t: Text) => {
      const at = placeAt(t, now - t.start), style = styleOf(t), line = { ...t, font: t.font ?? project.font, now: now - t.start, head: style.behind && above ? this.heads.get(t.id) : undefined };
      const paint = () => t.role === "title" ? style.title(p, w, h, line) : style.caption(p, w, h, line);
      let box: Box = { x: 0, y: 0, width: w, height: h };
      p.save(); p.direction = leftward(t.language) ? "rtl" : "ltr";
      if (at.scale !== 1 || at.turn) { p.save(); p.globalAlpha = 0; box = paint(); p.restore(); }
      const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
      p.translate(cx + at.x * w, cy + at.y * h); p.rotate((at.turn * Math.PI) / 180); p.scale(at.scale, at.scale); p.translate(-cx, -cy);
      p.globalAlpha = at.fade;
      box = paint();
      p.restore();
      boxes[t.id] = { width: box.width * at.scale, height: box.height * at.scale, x: box.x + at.x * w + (box.width * (1 - at.scale)) / 2, y: box.y + at.y * h + (box.height * (1 - at.scale)) / 2, turn: at.turn };
    };
    for (const t of texts) if (styleOf(t).behind) write(t);
    if (people && above) p.drawImage(people.picture, 0, 0, w, h);
    for (const layer of project.layers) {
      const inside = now - layer.start;
      if (inside < 0 || inside >= lengthOf(layer)) continue;
      const picture = await this.picture(layer, inside);
      if (!picture) continue;
      const at = placeAt(layer, inside), wide = w * 0.42, high = (wide / picture.width) * picture.height, short = Math.min(1, inside / 0.18);
      p.save();
      p.globalAlpha = at.fade * ease(short);
      p.translate(w / 2 + at.x * w, h / 2 + at.y * h); p.rotate((at.turn * Math.PI) / 180);
      move(p, layer.motion, inside, lengthOf(layer), w); p.scale(at.scale, at.scale);
      p.beginPath(); p.roundRect(-wide / 2, -high / 2, wide, high, w * 0.022); p.clip();
      p.drawImage(picture.source, -wide / 2, -high / 2, wide, high);
      p.restore();
      boxes[layer.id] = { x: w / 2 + at.x * w - (wide * at.scale) / 2, y: h / 2 + at.y * h - (high * at.scale) / 2, width: wide * at.scale, height: high * at.scale, turn: at.turn };
    }
    for (const t of texts) if (!styleOf(t).behind) write(t);
    if (project.sounds.some((s) => s.ai)) {
      // Always on screen, so a video shared without context is still honest.
      const u = Math.min(w, h) / 1080;
      p.globalAlpha = 1; p.textAlign = "left"; p.lineJoin = "round"; p.font = `600 ${Math.round(34 * u)}px ${family("en-IN")}`;
      p.lineWidth = 7 * u; p.strokeStyle = "rgb(12 13 28 / 0.88)"; p.strokeText("AI voice", 48 * u, 72 * u); p.fillStyle = "#fff"; p.fillText("AI voice", 48 * u, 72 * u);
    }
    p.globalAlpha = 1;
    return boxes;
  }

  /** Lets go of clips that are no longer in the project. */
  keep(project: Project) {
    this.heads.clear();
    const used = new Set([...project.clips, ...project.layers].map((c) => c.id));
    for (const [id, reader] of this.readers) if (!used.has(id)) { reader.close(); this.readers.delete(id); }
  }
  close() { for (const r of this.readers.values()) r.close(); this.readers.clear(); }
}

const joinOf = (project: Project, clip: Clip): Exclude<Join, "look"> => clip.join === "look" ? styles[project.look].join : clip.join;
function fit(c: HTMLCanvasElement, w: number, h: number) { const [x, y] = [Math.max(2, Math.round(w)), Math.max(2, Math.round(h))]; if (c.width !== x || c.height !== y) { c.width = x; c.height = y; } }

function move(p: Pen, motion: Clip["motion"], at: number, long: number, w: number) {
  const t = Math.min(1, at / Math.max(0.1, long));
  if (motion === "push") p.scale(1 + 0.12 * t, 1 + 0.12 * t);
  if (motion === "pull") p.scale(1.12 - 0.12 * t, 1.12 - 0.12 * t);
  if (motion === "drift") { p.scale(1.1, 1.1); p.translate((t - 0.5) * w * 0.07, 0); }
  if (motion === "punch") { const s = 1 + 0.14 * (1 - ease(at / 0.28)); p.scale(s, s); }
  if (motion === "shake") { p.scale(1.05, 1.05); p.translate(Math.sin(at * 31) * w * 0.006, Math.cos(at * 27) * w * 0.006); p.rotate(Math.sin(at * 23) * 0.006); }
}

const stretched = new Map<string, AudioBuffer>();
/** The sound of a stretch of a file at another speed, with its pitch kept. */
function sped(media: Media, from: number, to: number, speed: number) {
  const key = `${media.id}|${from}|${to}|${speed}`, known = stretched.get(key);
  if (known) return known;
  const buffer = media.buffer!, hz = buffer.sampleRate;
  const parts = Array.from({ length: buffer.numberOfChannels }, (_, c) => stretch(buffer.getChannelData(c).slice(Math.round(from * hz), Math.round(to * hz)), speed, hz));
  // Both sides are cut to one length, because each is matched on its own.
  const made = new AudioBuffer({ length: Math.max(1, Math.min(...parts.map((x) => x.length))), numberOfChannels: 1, sampleRate: hz });
  const mono = new Float32Array(made.length);
  parts.forEach((x) => { for (let i = 0; i < mono.length; i++) mono[i] += x[i] / parts.length; });
  made.copyToChannel(mono, 0);
  if (stretched.size > 40) stretched.delete(stretched.keys().next().value!);
  stretched.set(key, made);
  return made;
}

/** Puts every sound in place, starting from `from`. Used for playing and for the finished file. */
export function schedule(context: BaseAudioContext, all: Project, library: Library, from = 0, begin = 0, to: AudioNode = context.destination): AudioScheduledSourceNode[] {
  const project = shown(all);
  const out = context.createDynamicsCompressor();
  out.threshold.value = -4; out.knee.value = 3; out.ratio.value = 16; out.attack.value = 0.003; out.release.value = 0.12;
  out.connect(to);
  const voices = project.sounds.filter((s) => s.role === "voice"), soft = 0.14, end = duration(all), playing: AudioScheduledSourceNode[] = [];
  const hush = voices.filter((s) => s.before || s.after).map((s) => ({ from: s.start - s.before, to: s.start + lengthOf(s) + s.after }));
  const talk = voices.map((s) => ({ from: s.start, to: s.start + lengthOf(s) }));
  const dip = (ranges: { from: number; to: number }[], low: number) => ({
    at: (t: number) => Math.min(1, ...ranges.map((r) => t >= r.from && t <= r.to ? low : Math.min(1, low + (1 - low) * (Math.max(r.from - t, t - r.to) / soft)))),
    points: ranges.flatMap((r) => [r.from - soft, r.from, r.to, r.to + soft]),
  });
  const quiet = dip(hush, 0), duck = dip(talk, 0.35);
  const play = (media: string, a: number, b: number, speed: number, start: number, volume: number, under: ReturnType<typeof dip> | null) => {
    const file = library.get(media), long = Math.min((b - a) / speed, end - start), stop = start + long;
    if (!file?.buffer || volume <= 0 || long <= 0 || stop <= from) return;
    const source = context.createBufferSource(), gain = context.createGain(), edge = Math.min(0.012, long / 4), fast = Math.abs(speed - 1) > 0.02;
    source.buffer = fast ? sped(file, a, b, speed) : file.buffer;
    const level = (t: number) => volume * Math.min(1, Math.max(0, (t - start) / edge), Math.max(0, (stop - t) / edge)) * (under?.at(t) ?? 1);
    const when = (t: number) => begin + Math.max(0, t - from);
    gain.gain.setValueAtTime(level(Math.max(from, start)), when(start));
    for (const t of [start + edge, stop - edge, stop, ...under?.points ?? []].filter((t) => t > Math.max(from, start) && t <= stop).sort((x, y) => x - y)) gain.gain.linearRampToValueAtTime(level(t), when(t));
    source.connect(gain); gain.connect(out);
    const skip = Math.max(0, from - start);
    source.start(when(start), (fast ? 0 : a) + skip, long - skip);
    playing.push(source);
  };
  starts(project.clips).forEach((start, n) => { const c = project.clips[n]; play(c.media, c.from, c.to, c.speed, start, c.volume, quiet); });
  for (const l of project.layers) play(l.media, l.from, l.to, l.speed, l.start, l.volume, quiet);
  for (const s of project.sounds) play(s.media, s.from, s.to, s.speed, s.start, s.volume, s.role === "music" ? duck : null);
  return playing;
}

/** Canvas text falls back to a plain font until the right one has loaded. */
export async function loadFonts(project: Project) {
  await Promise.all([document.fonts.load(`600 34px ${family("en-IN")}`), ...project.texts.flatMap((t) => {
    const style = styleFor(project, t), font = t.font ?? project.font;
    if (style.letters) return [document.fonts.load(fontOf(style.letters, t.language, font), t.text)];
    const weights = { plain: [660, 700], poster: [800], signal: [540, 330], kolam: [600, 640] }[style.look];
    return weights.map((w) => document.fonts.load(`${w} 90px ${chosen(font, t.language)?.family ?? family(t.language)}`, t.text));
  })]);
}

/** The project as a finished video, ready for `shoot`. */
export async function filmOf(project: Project, library: Library): Promise<Film> {
  await loadFonts(project);
  const [width, height] = sizes[project.shape], seconds = Math.max(0.2, Math.ceil(duration(project) * fps) / fps);
  const mix = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  schedule(mix, project, library);
  const audio = await mix.startRendering(), stage = new Stage(library);
  return { width, height, seconds, poster: 0, audio, draw: async (screen, at) => { await stage.draw(screen, project, at); }, done: () => stage.close() };
}
export type { Place };
