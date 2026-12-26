import type { Font, Lettering } from "../../lib/editor.ts";
import type { Drawn } from "../../lib/types.ts";
import { ease } from "../studio/film.ts";
import { faceOf, type Face } from "./faces.ts";
import { chosen } from "./fonts.ts";
import type { Box, Line } from "./looks.ts";
import { fromRight } from "./order.ts";

/**
 * Ways to letter the captions, each with its own typeface and background. They work over any look, for captions and for titles.
 * Every size comes from the drawn shape of the words, so scripts with deep letters, such as Telugu, sit properly in their backgrounds.
 */
type Pen = CanvasRenderingContext2D;
type Style = { name: string; note: string; face: Face; draw: (p: Pen, w: number, h: number, line: Line) => Box };

const ink = "#1e2033", saffron = "#ff7a1a", indigo = "#3333cc", paper = "#ffffff", dark = "rgb(12 13 28 / 0.9)";
const out = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
/** Runs a little past its end and comes back, like something with weight. */
const spring = (x: number) => { const t = Math.min(1, Math.max(0, x)) - 1; return 1 + 2.6 * t ** 3 + 1.6 * t ** 2; };
const saying = (line: Line) => line.words.findLastIndex((w) => w.start <= line.now + 0.04);
const leave = (line: Line) => line.role === "title" ? ease((line.length - line.now) / Math.min(0.2, line.length / 3)) : 1;

type Row = { left: number; wide: number; base: number; top: number; words: { text: string; n: number; x: number; wide: number }[] };
type Block = { rows: Row[]; size: number; up: number; down: number; box: Box };

/** Breaks the words into even rows that fit, and centres them. `pad` and `gap` are shares of the letter size. */
function block(p: Pen, w: number, h: number, line: Line, face: Face, { size, pad = 0, gap = 0.3, between = 1.1, room = 0.86 }: { size: number; pad?: number; gap?: number; between?: number; room?: number }): Block {
  const { weight, family } = chosen(line.font, line.language) ?? faceOf(face, line.language), words = line.text.split(/\s+/).filter(Boolean), tall = h > w, title = line.role === "title";
  let big = size * (Math.min(w, h) / 1080) * (tall ? 1 : 0.8) * (title ? 1.3 : 1);
  const most = title ? 4 : 2, wide = w * room;
  let rows: { text: string; n: number; wide: number; x: number }[][] = [], space = 0;
  const lay = (limit: number) => {
    const made: typeof rows = [[]];
    let used = 0;
    words.forEach((text, n) => {
      const long = p.measureText(text).width;
      if (made.at(-1)!.length && used + space + long > limit) { made.push([]); used = 0; }
      const x = used + (made.at(-1)!.length ? space : 0);
      made.at(-1)!.push({ text, n, wide: long, x });
      used = x + long;
    });
    return made;
  };
  for (;; big *= 0.94) {
    p.font = `${weight} ${Math.round(big)}px ${family}`;
    space = p.measureText(" ").width * between;
    rows = lay(wide - pad * big * 2);
    if (big < 20 || (rows.length <= most && words.every((t) => p.measureText(t).width <= wide - pad * big * 2))) break;
  }
  // The narrowest shape with the same number of rows is the most even one.
  for (let limit = wide - pad * big * 2; rows.length > 1; limit *= 0.96) { const next = lay(limit); if (next.length > rows.length || limit < wide * 0.3) break; rows = next; }
  p.textBaseline = "alphabetic"; p.textAlign = "left";
  const m = p.measureText(line.text), up = Math.max(big * 0.62, m.actualBoundingBoxAscent), down = Math.max(big * 0.08, m.actualBoundingBoxDescent);
  const high = up + down, step = high + big * (gap + pad), all = step * rows.length - big * gap, middle = h * (title ? (tall ? 0.25 : 0.3) : tall ? 0.72 : 0.82), top = middle - all / 2;
  const placed = rows.map((words, i): Row => {
    const long = words.at(-1)!.x + words.at(-1)!.wide, left = (w - long) / 2, y = top + i * step + (big * pad) / 2;
    if (p.direction === "rtl") { const at = fromRight(words, space); words.forEach((word, k) => { word.x = at[k]; }); }
    return { left, wide: long, base: y + up, top: y, words };
  });
  const widest = Math.max(...placed.map((r) => r.wide)) + pad * big * 2;
  return { rows: placed, size: big, up, down, box: { x: (w - widest) / 2, y: top, width: widest, height: all } };
}
const around = (box: Box, scale: number, p: Pen) => { const x = box.x + box.width / 2, y = box.y + box.height / 2; p.translate(x, y); p.scale(scale, scale); p.translate(-x, -y); };
const each = (b: Block, work: (word: Row["words"][number], x: number, row: Row, i: number) => void) => b.rows.forEach((row, i) => row.words.forEach((word) => work(word, row.left + word.x, row, i)));
function edged(p: Pen, text: string, x: number, y: number, thick: number, fill: string, edge = dark) {
  p.lineJoin = "round"; p.lineWidth = thick; p.strokeStyle = edge; p.strokeText(text, x, y); p.fillStyle = fill; p.fillText(text, x, y);
}

/** White letters, and a saffron block that slides to the word being said. */
const highlight: Style = {
  name: "Highlight", note: "A saffron block follows the word being said", face: "poster",
  draw(p, w, h, line) {
    const b = block(p, w, h, line, "poster", { size: 132, gap: 0.34, between: 1.75 }), now = saying(line), a = ease(line.now / 0.1) * leave(line);
    p.globalAlpha *= a;
    around(b.box, 0.95 + 0.05 * out(line.now / 0.14), p);
    each(b, (word, x, row) => edged(p, word.text, x, row.base, b.size * 0.15, paper));
    const at = b.rows.flatMap((row) => row.words.map((word) => ({ word, row }))), here = at.find((s) => s.word.n === now);
    if (!here) return b.box;
    const before = at.find((s) => s.word.n === now - 1), t = out((line.now + 0.04 - line.words[now].start) / 0.13), from = before && before.row === here.row ? before : null;
    const mix = (x: number, y: number) => x + (y - x) * t, side = b.size * 0.2, rise = b.size * 0.13;
    const x = here.row.left + (from ? mix(from.word.x, here.word.x) : here.word.x), wide = from ? mix(from.word.wide, here.word.wide) : here.word.wide;
    p.save();
    if (!from) around({ x, y: here.row.top, width: wide, height: b.up + b.down }, 0.86 + 0.14 * spring(t), p);
    p.fillStyle = saffron; p.beginPath(); p.roundRect(x - side, here.row.top - rise, wide + side * 2, b.up + b.down + rise * 2, b.size * 0.2); p.fill();
    p.save(); p.clip();
    // Only what the block covers turns dark, so the change of colour travels with it.
    p.fillStyle = ink; for (const s of here.row.words) p.fillText(s.text, here.row.left + s.x, here.row.base);
    p.restore(); p.restore();
    return b.box;
  },
};

/** One or two words at a time, big and round, landing with a small bounce. */
const pop: Style = {
  name: "Pop", note: "Big round words that land one or two at a time", face: "round",
  draw(p, w, h, line) {
    const texts = line.text.split(/\s+/).filter(Boolean), said = line.words.length === texts.length, groups: { text: string; start: number }[] = [];
    texts.forEach((text, i) => {
      const last = groups.at(-1), start = said ? line.words[i].start : (i / texts.length) * line.length * 0.6;
      if (last && !last.text.includes(" ") && [...last.text].length + [...text].length <= 9) last.text += ` ${text}`; else groups.push({ text, start });
    });
    if (line.role === "title") groups.splice(0, Infinity, { text: line.text, start: 0 });
    const n = Math.max(0, groups.findLastIndex((g) => g.start <= line.now + 0.04)), group = groups[n], since = line.now + 0.04 - group.start;
    const b = block(p, w, h, { ...line, text: group.text }, "round", { size: 196 });
    p.globalAlpha *= out(since / 0.06) * leave(line);
    around(b.box, 0.7 + 0.3 * spring(since / 0.24), p);
    const drop = b.size * 0.055, colour = ["#ffffff", "#ffd84d", "#ffffff", "#ffb27a"][n % 4];
    each(b, (word, x, row) => { edged(p, word.text, x + drop, row.base + drop * 1.3, b.size * 0.2, dark); edged(p, word.text, x, row.base, b.size * 0.17, colour, "#20215e"); });
    return b.box;
  },
};

/** Dark letters on white paper that hugs every row. */
const label: Style = {
  name: "Label", note: "Dark words on a clean white label", face: "round",
  draw(p, w, h, line) {
    const b = block(p, w, h, line, "round", { size: 108, pad: 0.42, gap: -0.05 }), now = line.words.length ? saying(line) : Infinity, side = b.size * 0.42, rise = b.size * 0.21;
    p.globalAlpha *= ease(line.now / 0.08) * leave(line);
    around(b.box, 0.92 + 0.08 * spring(line.now / 0.2), p);
    p.fillStyle = paper; p.shadowColor = "rgb(12 13 40 / 0.35)"; p.shadowBlur = b.size * 0.3; p.shadowOffsetY = b.size * 0.08;
    // One shape for all rows, so they join without a seam.
    p.beginPath(); for (const row of b.rows) p.roundRect(row.left - side, row.top - rise, row.wide + side * 2, b.up + b.down + rise * 2, b.size * 0.3); p.fill();
    p.shadowColor = "transparent"; p.shadowBlur = 0; p.shadowOffsetY = 0;
    each(b, (word, x, row) => { p.fillStyle = word.n === now ? "#c24e00" : word.n < now ? ink : "rgb(30 32 51 / 0.55)"; p.fillText(word.text, x, row.base); });
    return { x: b.box.x, y: b.box.y - rise, width: b.box.width, height: b.box.height + rise };
  },
};

/** Slanted bands that wipe in, row by row. */
const ribbon: Style = {
  name: "Ribbon", note: "Slanted colour bands that wipe in", face: "poster",
  draw(p, w, h, line) {
    const b = block(p, w, h, line, "poster", { size: 124, pad: 0.44, gap: 0.02 }), side = b.size * 0.44, rise = b.size * 0.2, lean = b.size * 0.24;
    p.globalAlpha *= leave(line);
    b.rows.forEach((row, i) => {
      const t = out((line.now - i * 0.07) / 0.2), high = b.up + b.down + rise * 2, x = row.left - side, y = row.top - rise, wide = (row.wide + side * 2) * t, flip = i % 2 === 1, rtl = p.direction === "rtl";
      if (t <= 0) return;
      p.save(); if (rtl) p.translate(row.wide + side * 2 - wide, 0); p.beginPath();
      p.moveTo(x + lean, y); p.lineTo(x + lean + wide, y); p.lineTo(x + wide - lean, y + high); p.lineTo(x - lean, y + high); p.closePath();
      p.fillStyle = flip ? saffron : indigo; p.fill(); p.clip(); if (rtl) p.translate(wide - row.wide - side * 2, 0);
      p.fillStyle = flip ? ink : paper; for (const s of row.words) p.fillText(s.text, row.left + s.x + (1 - t) * b.size * (rtl ? 0.4 : -0.4), row.base);
      p.restore();
    });
    return { x: b.box.x - lean, y: b.box.y - rise, width: b.box.width + lean * 2, height: b.box.height + rise };
  },
};

/** Quiet serif letters, the way a feature film is subtitled. */
const cinema: Style = {
  name: "Cinema", note: "Quiet, elegant letters with no background", face: "book",
  draw(p, w, h, line) {
    const b = block(p, w, h, line, "book", { size: 100, gap: 0.34 }), said = line.words.length > 0;
    p.globalAlpha *= leave(line);
    p.shadowColor = "rgb(8 9 22 / 0.85)"; p.shadowBlur = b.size * 0.3; p.shadowOffsetY = b.size * 0.04;
    each(b, (word, x, row) => {
      const t = said ? out((line.now + 0.06 - (line.words[word.n]?.start ?? 0)) / 0.35) : out((line.now - word.n * 0.06) / 0.4);
      if (t <= 0) return;
      p.save(); p.globalAlpha *= t; p.fillStyle = "#fffaf2"; p.fillText(word.text, x, row.base + (1 - t) * b.size * 0.16); p.restore();
    });
    return b.box;
  },
};

/** A painted shop board: maroon enamel, a yellow line and yellow letters with a hard shadow. */
const board: Style = {
  name: "Signboard", note: "Yellow letters on a painted shop board", face: "poster",
  draw(p, w, h, line) {
    const b = block(p, w, h, line, "poster", { size: 122, pad: 0.5, gap: -0.16 }), side = b.size * 0.2, now = line.words.length ? saying(line) : Infinity, u = b.size / 100;
    const box = { x: b.box.x - side, y: b.box.y - b.size * 0.16, width: b.box.width + side * 2, height: b.box.height + b.size * 0.32 };
    p.globalAlpha *= ease(line.now / 0.08) * leave(line);
    around(box, 0.9 + 0.1 * spring(line.now / 0.24), p);
    p.shadowColor = "rgb(12 13 28 / 0.45)"; p.shadowBlur = 26 * u; p.shadowOffsetY = 10 * u;
    p.fillStyle = "#7c1230"; p.beginPath(); p.roundRect(box.x, box.y, box.width, box.height, 20 * u); p.fill();
    p.shadowColor = "transparent"; p.shadowBlur = 0; p.shadowOffsetY = 0;
    // The line dips in at the corners, as sign painters draw it.
    const m = 13 * u, r = 17 * u, [l, t, x, y] = [box.x + m, box.y + m, box.x + box.width - m, box.y + box.height - m];
    p.strokeStyle = "#ffc83d"; p.lineWidth = 4 * u; p.beginPath();
    p.moveTo(l + r, t); p.lineTo(x - r, t); p.arc(x, t, r, Math.PI, Math.PI / 2, true); p.lineTo(x, y - r); p.arc(x, y, r, -Math.PI / 2, Math.PI, true);
    p.lineTo(l + r, y); p.arc(l, y, r, 0, -Math.PI / 2, true); p.lineTo(l, t + r); p.arc(l, t, r, Math.PI / 2, 0, true); p.closePath(); p.stroke();
    each(b, (word, wx, row) => {
      p.fillStyle = "#33040f"; for (let k = 5; k > 0; k--) p.fillText(word.text, wx + k * 1.3 * u, row.base + k * 1.3 * u);
      p.fillStyle = word.n === now ? paper : "#ffc83d"; p.fillText(word.text, wx, row.base);
    });
    return box;
  },
};

export const letters: Record<Lettering, Style> = { highlight, label, pop, ribbon, cinema, board };
export const fontOf = (lettering: Lettering, language: Drawn, font?: Font) => { const { weight, family } = chosen(font, language) ?? faceOf(letters[lettering].face, language); return `${weight} 90px ${family}`; };
