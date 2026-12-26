import type { Grade, Join, Look } from "../../lib/editor.ts";
import type { Word } from "../../lib/revoice.ts";
import type { Drawn } from "../../lib/types.ts";
import { ease, family } from "../studio/film.ts";
import type { Font } from "../../lib/editor.ts";
import { chosen } from "./fonts.ts";
import { fromRight } from "./order.ts";

/**
 * The looks a video can have. Each one is a small set of drawing functions, so the preview and the finished file always match,
 * and a new look is one more entry here.
 */
export type Line = { text: string; language: Drawn; role: "title" | "caption"; font?: Font; words: Word[]; now: number; length: number; /** Where the speaker's hair starts, from the top, when words stand behind them. */ head?: number };
const wearing = (line: Line) => chosen(line.font, line.language)?.family ?? family(line.language);
export type Box = { x: number; y: number; width: number; height: number };
type Pen = CanvasRenderingContext2D;
type Style = {
  name: string; note: string; join: Exclude<Join, "look">;
  /** True when the words stand behind people in the picture. */
  behind?: boolean;
  /** Something for the picture itself, under the words. */
  dress?: (p: Pen, w: number, h: number, part: number, words: boolean) => void;
  caption: (p: Pen, w: number, h: number, line: Line) => Box;
  title: (p: Pen, w: number, h: number, line: Line) => Box;
};

const ink = "#14162a", saffron = "#ff7a1a", paper = "#ffffff", periwinkle = "#c7d2fe";
const out = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
const arrive = (line: Line, over = 0.25) => ease(line.now / over) * ease((line.length - line.now) / Math.min(0.2, line.length / 3));
const wordsOf = (line: Line) => line.text.split(/\s+/).filter(Boolean);

function fit(p: Pen, text: string, weight: number, face: string, size: number, room: number, least = 18) {
  for (;; size *= 0.94) {
    p.font = `${weight} ${Math.round(size)}px ${face}`;
    if (size <= least || p.measureText(text).width <= room) return size;
  }
}
/** The shape of a centred word as it is drawn, which can be wider and lower than its box. `shift` puts it in the middle. */
function inkOf(p: Pen, word: string) {
  const align = p.textAlign; p.textAlign = "center";
  const m = p.measureText(word); p.textAlign = align;
  const [left, right, up, down] = [m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent];
  return { wide: Math.max(1, left + right), high: Math.max(1, up + down), up, down, shift: (left - right) / 2 };
}
/** Rows of words that fit, keeping each word's place in the line. */
function rowsOf(p: Pen, words: string[], room: number) {
  const gap = p.measureText(" ").width, rows: { word: string; n: number; x: number }[][] = [[]], wide = [0];
  words.forEach((word, n) => {
    const w = p.measureText(word).width;
    if (rows.at(-1)!.length && wide.at(-1)! + gap + w > room) { rows.push([]); wide.push(0); }
    const x = wide.at(-1)! + (rows.at(-1)!.length ? gap : 0);
    rows.at(-1)!.push({ word, n, x });
    wide[wide.length - 1] = x + w;
  });
  if (p.direction === "rtl") for (const row of rows) { const at = fromRight(row.map((r) => ({ text: r.word, wide: p.measureText(r.word).width })), gap); row.forEach((r, i) => { r.x = at[i]; }); }
  return { rows, wide };
}
/** The word being said now, or -1 before the first one. */
const saying = (line: Line) => line.words.findLastIndex((w) => w.start <= line.now + 0.04);
const shade = (p: Pen, w: number, h: number, from: number, dark: number) => {
  const g = p.createLinearGradient(0, h * from, 0, h);
  g.addColorStop(0, "rgb(12 13 28 / 0)"); g.addColorStop(1, `rgb(12 13 28 / ${dark})`);
  p.fillStyle = g; p.fillRect(0, h * from, w, h * (1 - from));
};
const outlined = (p: Pen, text: string, x: number, y: number, thick: number) => {
  p.lineJoin = "round"; p.lineWidth = thick; p.strokeStyle = "rgb(12 13 28 / 0.88)"; p.strokeText(text, x, y);
  p.fillStyle = paper; p.fillText(text, x, y);
};

const plain: Style = {
  name: "Simple", note: "Clear outlined captions that suit anything", join: "fade",
  caption(p, w, h, line) {
    const u = Math.min(w, h) / 1080, size = fit(p, line.text, 660, wearing(line), (h > w ? 88 : 66) * u, w * 0.88);
    const y = h * (h > w ? 0.72 : 0.86), grow = 0.94 + 0.06 * ease(line.now / 0.12), wide = p.measureText(line.text).width;
    p.save(); p.translate(w / 2, y); p.scale(grow, grow); p.textAlign = "center"; outlined(p, line.text, 0, 0, size * 0.16); p.restore();
    return { x: (w - wide) / 2, y: y - size * 0.7, width: wide, height: size * 1.4 };
  },
  title(p, w, h, line) {
    const u = Math.min(w, h) / 1080, size = 88 * u, a = arrive(line);
    p.font = `700 ${Math.round(size)}px ${wearing(line)}`;
    const { rows, wide } = rowsOf(p, wordsOf(line), w * 0.78), row = size * 1.55, top = h * 0.2, most = Math.max(...wide);
    p.globalAlpha *= a; p.textAlign = "left";
    rows.forEach((r, i) => {
      const x = (w - wide[i]) / 2, y = top + i * (row + 8 * u) + (1 - a) * 26 * u;
      p.fillStyle = saffron; p.beginPath(); p.roundRect(x - 34 * u, y, wide[i] + 68 * u, row, 26 * u); p.fill();
      p.fillStyle = "#1e2033"; for (const s of r) p.fillText(s.word, x + s.x, y + row / 2 + 4 * u);
    });
    return { x: (w - most) / 2 - 34 * u, y: top, width: most + 68 * u, height: rows.length * (row + 8 * u) };
  },
};

/** One enormous word at a time, standing behind the person who says it. */
const poster: Style = {
  name: "Poster", note: "One giant word at a time, standing behind the speaker", join: "slam", behind: true,
  dress(p, w, h, _part, words) {
    p.save(); p.globalCompositeOperation = "multiply";
    const g = p.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgb(120 104 196)"); g.addColorStop(0.55, "rgb(255 226 206)"); g.addColorStop(1, "rgb(196 128 104)");
    p.globalAlpha = words ? 0.55 : 0.4; p.fillStyle = g; p.fillRect(0, 0, w, h); p.restore();
  },
  caption(p, w, h, line) {
    const face = wearing(line), words = wordsOf(line), n = Math.max(0, line.words.length ? saying(line) : Math.floor((line.now / line.length) * words.length));
    const word = (line.words[n]?.text ?? words[Math.min(n, words.length - 1)] ?? "").replace(/^["“'(]+|[.,!?;:।…"”')؟،۔᱾᱿꯫]+$/gu, "") || line.text;
    const since = line.now - (line.words[n]?.start ?? (n / words.length) * line.length);
    let size = fit(p, word, 800, face, h * (h > w ? 0.24 : 0.5), w * 0.94), y = h * (h > w ? 0.3 : 0.4), ink = inkOf(p, word);
    // Letters can reach past their own width, so the drawn shape is what has to fit.
    const top = h * 0.055, tuck = 0.14, low = line.head === undefined ? Infinity : line.head * h;
    const shrink = Math.min(1, (w * 0.93) / ink.wide, (low - top) / (1 - tuck) / ink.high);
    if (shrink < 1) { size *= shrink; p.font = `800 ${Math.round(size)}px ${face}`; ink = inkOf(p, word); }
    // The word rests on the speaker's hair. Only its feet go behind.
    y = Math.max(top + ink.up, low < Infinity ? Math.min(y, low + ink.high * tuck - ink.down) : y);
    const land = 1.22 - 0.22 * out(since / 0.13);
    p.save(); p.translate(w / 2, y); p.scale(land, land); p.textAlign = "center"; p.globalAlpha *= out(since / 0.07);
    p.fillStyle = n % 3 === 2 ? saffron : paper; p.fillText(word, ink.shift, 0); p.restore();
    return { x: (w - ink.wide) / 2, y: y - ink.up, width: ink.wide, height: ink.high };
  },
  title(p, w, h, line) {
    const face = wearing(line), words = wordsOf(line), a = ease((line.length - line.now) / 0.12);
    // Every row is stretched to the full width, like a film poster.
    const rows: string[] = [];
    const letters = Math.max(6, line.text.length / Math.min(4, Math.max(1, words.length)));
    for (const word of words) { const last = rows.at(-1); if (last && last.length + word.length <= letters) rows[rows.length - 1] = `${last} ${word}`; else rows.push(word); }
    // With a speaker in the picture, the last row is the one that goes behind them.
    const low = line.head === undefined ? h : Math.max(h * 0.3, line.head * h), room = Math.min(h * 0.62, line.head === undefined ? h : low * 1.12 - h * 0.05), most = room / rows.length / 1.12, gap = h * 0.02;
    // Indian letters reach far above and below their line, so rows are stacked by the shapes that are drawn.
    const set = (r: string, size: number) => { p.font = `800 ${Math.round(size)}px ${face}`; return { size, ink: inkOf(p, r) }; }, high = (all: { ink: { high: number } }[]) => all.reduce((sum, r) => sum + r.ink.high, gap * (all.length - 1));
    let drawn = rows.map((r) => { const first = set(r, fit(p, r, 800, face, Math.min(most, h * 0.3), w * 0.92)); return first.ink.wide > w * 0.92 ? set(r, first.size * w * 0.92 / first.ink.wide) : first; });
    if (high(drawn) > room) { const k = room / high(drawn); drawn = rows.map((r, i) => set(r, drawn[i].size * k)); }
    const tall = high(drawn), top = Math.max(h * 0.05, Math.min(h * 0.36 - tall / 2, line.head === undefined ? h : low * 1.12 - tall));
    let y = top; p.textAlign = "center";
    rows.forEach((r, i) => {
      const { size, ink } = drawn[i], since = line.now - i * 0.11, land = 1.25 - 0.25 * out(since / 0.16);
      p.save(); p.globalAlpha *= a * out(since / 0.08); p.translate(w / 2, y + ink.up); p.scale(land, land);
      p.font = `800 ${Math.round(size)}px ${face}`; p.fillStyle = i % 2 ? saffron : paper; p.fillText(r, ink.shift, 0); p.restore();
      y += ink.high + gap;
    });
    return { x: w * 0.04, y: top, width: w * 0.92, height: tall };
  },
};

/** Thin lines and one accent. Each word lights up as it is said. */
const signal: Style = {
  name: "Signal", note: "Thin lines, and words that light up as they’re said", join: "line",
  dress(p, w, h, part, words) {
    const u = Math.min(w, h) / 1080, m = 44 * u, arm = 30 * u;
    if (words) shade(p, w, h, 0.5, 0.78);
    p.strokeStyle = "rgb(255 255 255 / 0.7)"; p.lineWidth = Math.max(1, 2.5 * u); p.beginPath();
    for (const [x, y, dx, dy] of [[w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]] as const) { p.moveTo(x + dx * arm, y); p.lineTo(x, y); p.lineTo(x, y + dy * arm); }
    p.stroke();
    p.fillStyle = "rgb(255 255 255 / 0.3)"; p.fillRect(m + arm * 1.6, h - m - 1.5 * u, w - (m + arm * 1.6) * 2, 3 * u);
    p.fillStyle = saffron; p.fillRect(m + arm * 1.6, h - m - 1.5 * u, (w - (m + arm * 1.6) * 2) * part, 3 * u);
  },
  caption(p, w, h, line) {
    const u = Math.min(w, h) / 1080, size = (h > w ? 74 : 56) * u, x = w * 0.085, words = wordsOf(line), now = line.words.length ? saying(line) : words.length;
    fit(p, words.reduce((a, b) => a.length > b.length ? a : b, ""), 540, wearing(line), size, w * 0.8);
    const { rows, wide } = rowsOf(p, words, w * 0.83), rtl = p.direction === "rtl", most = Math.max(...wide), left = (i: number) => rtl ? w - x - wide[i] : x, bar = Math.min(w * 0.83, 120 * u) * out(line.now / 0.3), high = size * 1.42, bottom = h * (h > w ? 0.86 : 0.88), top = bottom - rows.length * high;
    p.globalAlpha *= ease(line.now / 0.1); p.textAlign = "left";
    p.fillStyle = saffron; p.fillRect(rtl ? w - x - bar : x, top - 20 * u, bar, 4 * u);
    rows.forEach((r, i) => { for (const s of r) { p.fillStyle = s.n === now && line.words.length ? "#ffb27a" : s.n < now ? paper : "rgb(255 255 255 / 0.5)"; p.fillText(s.word, left(i) + s.x, top + high * (i + 0.5)); } });
    return { x: rtl ? w - x - most : x, y: top - 24 * u, width: most, height: bottom - top + 24 * u };
  },
  title(p, w, h, line) {
    const u = Math.min(w, h) / 1080, size = (h > w ? 118 : 110) * u, x = w * 0.085, a = ease((line.length - line.now) / 0.2);
    fit(p, wordsOf(line).reduce((m, b) => m.length > b.length ? m : b, ""), 330, wearing(line), size, w * 0.8);
    const { rows, wide } = rowsOf(p, wordsOf(line), w * 0.8), rtl = p.direction === "rtl", most = Math.max(...wide), left = (i: number) => rtl ? w - x - 34 * u - wide[i] : x + 34 * u, high = size * 1.24, top = h * 0.4 - (rows.length * high) / 2;
    p.fillStyle = `rgb(12 13 28 / ${0.42 * a * ease(line.now / 0.3)})`; p.fillRect(-w, -h, w * 3, h * 3);
    p.globalAlpha *= a; p.textAlign = "left";
    const tall = rows.length * high + 40 * u;
    p.fillStyle = saffron; p.fillRect(rtl ? w - x - 4 * u : x, top - 20 * u, 4 * u, tall * out(line.now / 0.45));
    rows.forEach((r, i) => {
      const since = out((line.now - 0.12 - i * 0.09) / 0.45);
      p.save(); p.beginPath(); p.rect(0, top + high * i - high * 0.12, w, high * 1.24); p.clip();
      p.fillStyle = paper; p.globalAlpha *= since; for (const s of r) p.fillText(s.word, left(i) + s.x, top + high * (i + 0.5) + (1 - since) * high * 0.7); p.restore();
    });
    return { x: rtl ? w - x - 34 * u - most : x, y: top - 20 * u, width: most + 34 * u, height: tall };
  },
};

/**
 * One line that loops around every dot of a grid and comes back to where it began, the way a sikku kolam is drawn.
 * It runs at 45 degrees between the dots and turns at the edges. When the sides share no factor, one line reaches every dot.
 * `part` is how much of it has been drawn.
 */
export function kolam(p: Pen, x: number, y: number, size: number, part: number, across = 4, colour = paper) {
  const down = across + 1, cell = size / (across + down) * 1.42, long = 2 * across * down, steps = long * 12, end = Math.floor(steps * Math.min(1, part)), round = 0.985;
  // A zigzag with rounded turns.
  const bounce = (t: number, side: number) => (side / 2) * (1 - Math.asin(round * Math.cos((t / side) * Math.PI)) / Math.asin(round));
  const turn = (u: number, v: number) => [x + (u - v) * cell * Math.SQRT1_2, y + (u + v) * cell * Math.SQRT1_2] as const;
  const spot = (i: number) => { const t = (i / steps) * long; return turn(bounce(t + 0.5, across) - across / 2, bounce(t, down) - down / 2); };
  p.save(); p.lineCap = p.lineJoin = "round"; p.strokeStyle = p.fillStyle = colour; p.lineWidth = Math.max(1.5, cell * 0.075);
  for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) { const [px, py] = turn(i + 0.5 - across / 2, j + 0.5 - down / 2); dot(p, px, py, cell * 0.075); }
  p.beginPath(); for (let i = 0; i <= end; i++) { const [px, py] = spot(i); if (i) p.lineTo(px, py); else p.moveTo(px, py); } p.stroke();
  if (end > 0 && end < steps) { const [px, py] = spot(end); p.fillStyle = saffron; p.beginPath(); p.arc(px, py, cell * 0.14, 0, 7); p.fill(); }
  p.restore();
}
const dot = (p: Pen, x: number, y: number, r: number) => { p.beginPath(); p.arc(x, y, r, 0, Math.PI * 2); p.fill(); };

const kolams: Style = {
  name: "Kolam", note: "Dots and a single looping line, like the ones drawn at the door", join: "dots",
  dress(p, w, h, _part, words) { if (words) shade(p, w, h, 0.48, 0.72); },
  caption(p, w, h, line) {
    const u = Math.min(w, h) / 1080, size = fit(p, line.text, 600, wearing(line), (h > w ? 82 : 60) * u, w * 0.86), y = h * (h > w ? 0.74 : 0.84);
    const wide = p.measureText(line.text).width;
    p.globalAlpha *= ease(line.now / 0.14); p.textAlign = "center"; p.fillStyle = paper; p.fillText(line.text, w / 2, y);
    const dots = Math.max(5, Math.round(wide / (34 * u))), last = line.words.at(-1)?.end ?? line.length * 0.9, part = Math.min(1, line.now / Math.max(0.1, last)) * dots, under = y + size * 0.98;
    for (let i = 0; i < dots; i++) {
      const x = w / 2 + (i - (dots - 1) / 2) * 34 * u, on = Math.min(1, Math.max(0, part - (p.direction === "rtl" ? dots - 1 - i : i)));
      p.fillStyle = on ? saffron : "rgb(255 255 255 / 0.55)"; dot(p, x, under - Math.sin(on * Math.PI) * 12 * u, (4 + on * 3) * u);
    }
    return { x: (w - wide) / 2, y: y - size * 0.7, width: wide, height: size * 1.9 };
  },
  title(p, w, h, line) {
    const u = Math.min(w, h) / 1080, a = ease((line.length - line.now) / 0.25), size = 96 * u, across = Math.min(w, h) * 0.98, y = h * 0.42;
    const veil = p.createRadialGradient(w / 2, y, 0, w / 2, y, across * 0.75);
    veil.addColorStop(0, `rgb(20 22 42 / ${0.82 * a})`); veil.addColorStop(1, `rgb(20 22 42 / ${0.25 * a})`);
    p.fillStyle = veil; p.fillRect(-w, -h, w * 3, h * 3);
    p.globalAlpha *= a;
    p.save(); p.globalAlpha *= 0.55; kolam(p, w / 2, y, across, ease(line.now / Math.min(1.6, line.length * 0.6)), 4, periwinkle); p.restore();
    fit(p, wordsOf(line).reduce((m, b) => m.length > b.length ? m : b, ""), 640, wearing(line), size, w * 0.62);
    const { rows, wide } = rowsOf(p, wordsOf(line), w * 0.64), high = size * 1.36, top = y - (rows.length * high) / 2;
    const back = p.createRadialGradient(w / 2, y, 0, w / 2, y, Math.max(...wide) * 0.75);
    back.addColorStop(0, "rgb(20 22 42 / 0.9)"); back.addColorStop(0.6, "rgb(20 22 42 / 0.75)"); back.addColorStop(1, "rgb(20 22 42 / 0)");
    p.fillStyle = back; p.fillRect(0, 0, w, h);
    p.globalAlpha *= ease((line.now - 0.15) / 0.4); p.textAlign = "left"; p.fillStyle = paper;
    rows.forEach((r, i) => { for (const s of r) p.fillText(s.word, (w - wide[i]) / 2 + s.x, top + high * (i + 0.5)); });
    return { x: (w - across) / 2, y: y - across / 2, width: across, height: across };
  },
};

export const styles: Record<Look, Style> = { plain, poster, signal, kolam: kolams };
export const joinNames: Record<Join, string> = { cut: "None", look: "Match the look", fade: "Fade", dip: "Dip to dark", slide: "Slide", zoom: "Zoom", line: "Line wipe", dots: "Kolam dots", slam: "Slam" };
export const joinTime: Record<Exclude<Join, "look">, number> = { cut: 0, fade: 0.4, dip: 0.5, slide: 0.4, zoom: 0.4, line: 0.55, dots: 0.7, slam: 0.28 };

/** Draws the change from one shot to the next. `t` goes from 0 to 1. */
export function drawJoin(p: Pen, kind: Exclude<Join, "look">, a: CanvasImageSource, b: CanvasImageSource, t: number, w: number, h: number) {
  const s = ease(t), u = Math.min(w, h) / 1080;
  const zoomed = (picture: CanvasImageSource, z: number) => p.drawImage(picture, (w - w * z) / 2, (h - h * z) / 2, w * z, h * z);
  p.save();
  if (kind === "fade") { p.drawImage(a, 0, 0, w, h); p.globalAlpha = s; p.drawImage(b, 0, 0, w, h); }
  else if (kind === "dip") { p.drawImage(t < 0.5 ? a : b, 0, 0, w, h); p.globalAlpha = 1 - Math.abs(s * 2 - 1); p.fillStyle = ink; p.fillRect(0, 0, w, h); }
  else if (kind === "slide") { p.drawImage(a, -w * s, 0, w, h); p.drawImage(b, w * (1 - s), 0, w, h); }
  else if (kind === "zoom") { zoomed(a, 1 + s * 0.6); p.globalAlpha = ease((t - 0.3) / 0.5); zoomed(b, 1.3 - 0.3 * s); }
  else if (kind === "slam") {
    if (t < 0.18) { p.drawImage(a, 0, 0, w, h); p.globalAlpha = 0.9; p.fillStyle = saffron; p.fillRect(0, 0, w, h); }
    else zoomed(b, 1.16 - 0.16 * out((t - 0.18) / 0.82));
  } else if (kind === "line") {
    const x = w * s;
    p.drawImage(a, 0, 0, w, h); p.beginPath(); p.rect(0, 0, x, h); p.clip(); p.drawImage(b, 0, 0, w, h); p.restore(); p.save();
    p.fillStyle = saffron; p.fillRect(x - 2 * u, 0, 5 * u, h);
  } else if (kind === "dots") {
    // Dots appear on a grid, then each one opens into the next shot.
    p.drawImage(a, 0, 0, w, h);
    const gap = Math.min(w, h) / 6, across = Math.ceil(w / gap) + 1, down = Math.ceil(h / gap) + 1, far = Math.hypot(w, h) / 2;
    p.beginPath();
    for (let i = 0; i < across; i++) for (let j = 0; j <= down; j++) {
      const x = (i + (j % 2) / 2 - 0.25) * gap, y = j * gap * 0.87, late = Math.hypot(x - w / 2, y - h / 2) / far;
      const r = ease((t * 1.5 - late * 0.5)) * gap * 0.68;
      if (r > 0.5) { p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2); }
    }
    p.clip(); p.drawImage(b, 0, 0, w, h); p.restore(); p.save();
    p.globalAlpha = Math.sin(Math.PI * Math.min(1, t)) * 0.95;
    kolam(p, w / 2, h / 2, Math.min(w, h) * 0.8, ease(t * 1.25));
  } else p.drawImage(b, 0, 0, w, h);
  p.restore();
}

export const gradeNames: Record<Grade, string> = { none: "Natural", warm: "Warm", cool: "Cool", mono: "Black and white", dusk: "Dusk", bold: "Bold" };
/** Colours a picture by blending, which every browser can do. */
export function drawGrade(p: Pen, grade: Grade, w: number, h: number) {
  const lay = (mode: GlobalCompositeOperation, colour: string, alpha: number) => { p.globalCompositeOperation = mode; p.globalAlpha = alpha; p.fillStyle = colour; p.fillRect(0, 0, w, h); };
  p.save();
  if (grade === "warm") { lay("soft-light", "#ff9a4a", 0.4); lay("multiply", "#fff0dc", 0.7); }
  if (grade === "cool") { lay("soft-light", "#5b8cff", 0.38); lay("multiply", "#e6eeff", 0.7); }
  if (grade === "mono") { lay("saturation", "#808080", 1); lay("overlay", "#808080", 0.35); }
  if (grade === "dusk") { lay("soft-light", "#6a4bd8", 0.5); lay("screen", "#5a2418", 0.35); }
  if (grade === "bold") { lay("saturation", "#ff2a2a", 0.22); lay("overlay", "#8a8a8a", 0.4); }
  p.restore();
}
