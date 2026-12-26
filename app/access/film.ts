import { sourceAt, type Plan } from "../../lib/describe.ts";
import type { Look, Row } from "../../lib/access.ts";
import { leftward, type Drawn } from "../../lib/types.ts";
import type { Source } from "../revoice/video.ts";
import { family, type Film } from "../studio/film.ts";

/** Captions on a dark strip, so they can be read over any picture. Their moments are those of the original video. */
export async function captioned(film: Film, plan: Plan, rows: Row[], language: Drawn): Promise<Film> {
  const { width, height } = film, upright = height > width, unit = Math.min(width, height) / 1080, face = family(language), pen = document.createElement("canvas").getContext("2d")!;
  await document.fonts.load(`600 60px ${face}`, rows.map((r) => r.text).join(" ").slice(0, 600));
  const sized = rows.map((r) => {
    let size = (upright ? 68 : 56) * unit;
    for (; ; size *= 0.94) {
      pen.font = `600 ${Math.round(size)}px ${face}`;
      if (size < 20 * unit || pen.measureText(r.text).width <= width * 0.84) break;
    }
    return { ...r, size, font: pen.font, wide: pen.measureText(r.text).width };
  });
  return {
    ...film,
    async draw(canvas, now) {
      await film.draw(canvas, now);
      const at = sourceAt(plan, now), row = sized.findLast((r) => r.from <= at && at < r.to);
      if (!row) return;
      const p = canvas.getContext("2d", { alpha: false })!, x = width / 2, y = height * (upright ? 0.76 : 0.88), padX = row.size * 0.45, high = row.size * 1.75;
      p.save();
      p.fillStyle = "rgb(12 13 28 / 0.86)";
      p.beginPath(); p.roundRect(x - row.wide / 2 - padX, y - high / 2, row.wide + padX * 2, high, row.size * 0.3); p.fill();
      p.font = row.font; p.fillStyle = "#fff"; p.textAlign = "center"; p.textBaseline = "middle"; p.direction = leftward(language) ? "rtl" : "ltr";
      p.fillText(row.text, x, y + row.size * 0.04);
      p.restore();
    },
  };
}

/** How bright the picture is, 15 times a second, in 16 by 16 squares. All of it is measured on this device. */
export async function looksOf(source: Source, signal: AbortSignal): Promise<Look[]> {
  const side = 16, c = Object.assign(document.createElement("canvas"), { width: side, height: side }), pen = c.getContext("2d", { willReadFrequently: true })!, times: number[] = [], looks: Look[] = [];
  for (let t = 0; t < source.seconds - 0.03; t += 1 / 15) times.push(t);
  const line = (v: number) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  let n = 0;
  for await (const frame of source.sink.canvasesAtTimestamps(times.map((t) => source.first + t))) {
    const at = times[n++];
    if (signal.aborted) throw new DOMException("Stopped", "AbortError");
    if (!frame) continue;
    pen.drawImage(frame.canvas, 0, 0, side, side);
    const { data } = pen.getImageData(0, 0, side, side), light = new Float32Array(side * side);
    for (let i = 0; i < light.length; i++) light[i] = 0.2126 * line(data[i * 4]) + 0.7152 * line(data[i * 4 + 1]) + 0.0722 * line(data[i * 4 + 2]);
    looks.push({ at, light });
    if (n % 45 === 0) await new Promise((r) => setTimeout(r));
  }
  return looks;
}
