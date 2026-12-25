import type { Language } from "./types.ts";

/**
 * One part of a Short: one spoken line, and the shots shown while it is heard.
 * `cuts` says where each shot starts inside the part, from 0 to 1.
 */
export type Slot = { role: string; guide: string; seconds: number; cuts: number[]; words: boolean };
export type Template = { name: string; use: string; slots: Slot[] };

const even = (shots: number) => Array.from({ length: shots }, (_, i) => i / shots);
/** `words` puts a few words on the screen as well as the captions. */
const slot = (role: string, seconds: number, shots: number, guide: string, words = false): Slot => ({ role, seconds, cuts: even(shots), guide, words });

export const templates = {
  story: {
    name: "Hook and twist", use: "A small story with a turn at the end",
    slots: [
      slot("Hook", 3, 1, "One line that makes a stranger stop scrolling. Start in the middle of something. Never greet, never introduce.", true),
      slot("Build", 5, 2, "What was going on. One concrete detail."),
      slot("Trouble", 5, 2, "What went wrong, or what nobody noticed."),
      slot("Twist", 4, 1, "The thing that changes how the start looked."),
      slot("Last line", 4, 1, "Land it. The strongest word comes last. No moral, no request to subscribe."),
    ],
  },
  pitch: {
    name: "Film pitch", use: "Sell a film idea in under 30 seconds",
    slots: [
      slot("The world", 4, 2, "Where we are, in one picture. Trailer narration, not description."),
      slot("The person", 4, 1, "Who we follow and what they want."),
      slot("The trouble", 5, 3, "What stands in the way. The pace rises."),
      slot("The choice", 5, 2, "The impossible decision they face."),
      slot("The question", 4, 1, "Leave the audience needing the answer.", true),
    ],
  },
  three: {
    name: "Three things", use: "Tips, places, dishes, reasons",
    slots: [
      slot("Promise", 3, 1, "Say what the three things are, so skipping feels like a loss.", true),
      slot("First", 5, 2, "The first thing. Name it, then one useful detail. On screen: its name.", true),
      slot("Second", 5, 2, "The second thing. Name it, then one useful detail. On screen: its name.", true),
      slot("Third", 5, 2, "The best one, kept for last. On screen: its name.", true),
      slot("Close", 3, 1, "One short line that sends them to try it."),
    ],
  },
  shop: {
    name: "Local business", use: "A shop, a stall, a maker, a service",
    slots: [
      slot("Hook", 3, 1, "The most surprising true thing you were told about this place, said as a small scene. Not a claim that it is famous.", true),
      slot("The maker", 5, 2, "Who makes it, and how. Show care through one real action."),
      slot("The taste", 5, 3, "What it is like to have it. Senses, not adjectives."),
      slot("Come by", 4, 1, "Invite them the way a neighbour would. Give the place, time or price only if you were told it.", true),
    ],
  },
  change: {
    name: "Before and after", use: "A makeover, a repair, a recipe, a journey",
    slots: [
      slot("Before", 4, 1, "How it was. Be honest about how bad.", true),
      slot("The work", 6, 4, "What it took. Quick, physical, one action after another."),
      slot("After", 5, 1, "The reveal. Say less than the picture shows.", true),
      slot("What stays", 4, 1, "What it meant to someone."),
    ],
  },
} satisfies Record<string, Template>;

export type TemplateId = keyof typeof templates;
export const templateIds = Object.keys(templates) as [TemplateId, ...TemplateId[]];

/** The longest Short we make. More than this and the voice alone costs over two rupees. */
export const longest = 45;
const most = 7;
const round = (x: number) => Number(x.toFixed(3));

/**
 * Turns the cuts of another video into a template. Shots that are too short to hold a spoken
 * line are grouped, and keep their own rhythm inside the group.
 */
export function fromCuts(cuts: number[], length: number): Slot[] {
  const total = Math.min(length, longest);
  const starts = [0, ...cuts.filter((c) => c > 0.2 && c < total - 0.2).sort((a, b) => a - b)];
  const goal = Math.max(2.5, total / most);
  const groups: number[][] = [];
  let from = 0;
  for (const start of starts) {
    // A new part starts at a cut, once the part before is long enough and enough time is left.
    if (!groups.length || (start - from >= goal * 0.85 && total - start >= 2 && groups.length < most)) { groups.push([start]); from = start; }
    else groups[groups.length - 1].push(start);
  }
  // One long unbroken shot still needs a few separate lines.
  if (groups.length < 2) {
    const parts = Math.max(1, Math.min(5, Math.round(total / 5)));
    const inside = groups[0];
    groups.splice(0, 1, ...Array.from({ length: parts }, (_, i) => {
      const a = (total * i) / parts, b = (total * (i + 1)) / parts;
      return [a, ...inside.filter((c) => c > a + 0.1 && c < b)];
    }));
  }
  return groups.map((group, i) => {
    const end = groups[i + 1]?.[0] ?? total, seconds = end - group[0];
    const first = i === 0, last = i === groups.length - 1 && i > 0;
    return {
      role: first ? "Hook" : last ? "Last line" : `Part ${i + 1}`,
      guide: first ? "One line that makes a stranger stop scrolling." : last ? "Land it. The strongest word comes last." : "Move the story one step on. One new thing only.",
      seconds: round(seconds), cuts: group.slice(0, 8).map((c) => round((c - group[0]) / seconds)), words: first,
    };
  });
}

/** A template typed by hand: one part per line, "Hook: ask a question, 3 sec". */
export function fromLines(text: string): Slot[] {
  const rows = text.split("\n").map((r) => r.replace(/^[\s\-*•\d.)]+(?=\p{L})/u, "").trim()).filter(Boolean).slice(0, most);
  const slots = rows.map((row): Slot => {
    const time = row.match(/(\d+(?:\.\d+)?)\s*(?:s|sec|secs|second|seconds)\b/i);
    const seconds = Math.min(12, Math.max(2, Number(time?.[1] ?? 4)));
    const clean = (time ? row.replace(time[0], "") : row).replace(/[\s,;(\[–-]+[)\]]?\s*$/u, "").trim();
    const [role, ...rest] = clean.split(":");
    const guide = rest.join(":").trim() || clean;
    return { role: role.trim().slice(0, 40) || "Part", guide: guide.slice(0, 200), seconds, cuts: even(seconds >= 5 ? 2 : 1), words: false };
  });
  if (slots[0]) slots[0].words = true;
  const total = slots.reduce((sum, s) => sum + s.seconds, 0);
  return total > longest ? slots.map((s) => ({ ...s, seconds: round((s.seconds * longest) / total) })) : slots;
}

/** Words a voice gets through in a second, from our own recordings. Telugu and Tamil words are long, so there are fewer. */
const pace: Record<Language, number> = {
  "te-IN": 1.6, "ta-IN": 1.5, "kn-IN": 1.5, "ml-IN": 1.5, "hi-IN": 2, "en-IN": 2.1, "bn-IN": 1.9, "mr-IN": 1.8, "gu-IN": 2, "pa-IN": 2, "od-IN": 1.8,
};
export const wordsFor = (seconds: number, language: Language) => Math.max(3, Math.round(seconds * pace[language]));

/** What we know about a clip after looking at it here in the browser. */
export type Footage = { seconds: number; still: boolean; frames: { at: number; good: number }[]; cuts: number[] };
export type Pick = { clip: number; at: number };
export type Shot = { part: number; clip: number; start: number; end: number; from: number; speed: number };

/**
 * Finds the stretch of a clip to show. It stays near the chosen moment, inside one shot of the
 * original, and prefers steady, well-lit frames that have not been used yet.
 */
export function stretch(clip: Footage, near: number, need: number, used: [number, number][]) {
  if (clip.still) return { from: 0, speed: 1 };
  const edges = [0, ...clip.cuts.filter((c) => c > 0 && c < clip.seconds), clip.seconds];
  const i = Math.max(0, edges.findLastIndex((e, n) => e <= near + 0.01 && n < edges.length - 1));
  const [low, high] = [edges[i], edges[i + 1]];
  // Too short for the line: slow it down a little. After that, the last frame holds.
  if (high - low <= need) return { from: low, speed: Math.max(0.5, (high - low) / need) };
  let best = low, top = -Infinity;
  for (let from = low; from <= high - need + 0.001; from += 0.1) {
    const inside = clip.frames.filter((f) => f.at >= from && f.at < from + need);
    const good = inside.length ? inside.reduce((s, f) => s + f.good, 0) / inside.length : 0.4;
    const again = used.reduce((s, [a, b]) => s + Math.max(0, Math.min(b, from + need) - Math.max(a, from)), 0) / need;
    const away = near < from ? from - near : near > from + need ? near - from - need : 0;
    const total = good - again * 3 - away * 0.8;
    if (total > top) { top = total; best = from; }
  }
  return { from: round(best), speed: 1 };
}

/** Lays the shots under the voice. Every part starts exactly when its line does. */
export function cut(slots: Slot[], times: number[], end: number, picks: Pick[][], clips: Footage[]): Shot[] {
  const used = clips.map((): [number, number][] => []);
  return slots.flatMap((slot, part) => {
    const a = part === 0 ? 0 : times[part], b = times[part + 1] ?? end;
    // A shot under half a second is a flicker, so a short line gets fewer shots.
    const cuts = slot.cuts.filter((c, i) => i === 0 || (c * (b - a) >= 0.5 && (1 - c) * (b - a) >= 0.5));
    return cuts.map((c, i): Shot => {
      const start = a + c * (b - a), stop = i + 1 < cuts.length ? a + cuts[i + 1] * (b - a) : b;
      const { clip, at } = picks[part][i % picks[part].length];
      const found = stretch(clips[clip], at, stop - start, used[clip]);
      if (!clips[clip].still) used[clip].push([found.from, found.from + (stop - start) * found.speed]);
      return { part, clip, start: round(start), end: round(stop), ...found };
    });
  });
}

/** Finds the hard cuts in a video from small grey pictures of it, taken `every` seconds. */
export function findCuts(frames: Uint8Array[], every: number): number[] {
  const change = frames.map((f, i) => {
    if (!i) return 0;
    let sum = 0;
    for (let p = 0; p < f.length; p++) sum += Math.abs(f[p] - frames[i - 1][p]);
    return sum / f.length;
  });
  const cuts: number[] = [];
  change.forEach((c, i) => {
    // A cut stands far above the movement around it. A shaky camera is high everywhere.
    const around = [...change.slice(Math.max(1, i - 5), i), ...change.slice(i + 1, i + 6)].sort((a, b) => a - b);
    const usual = around[Math.floor(around.length / 2)] ?? 0;
    if (c > 14 && c > usual * 3 + 4 && i * every - (cuts.at(-1) ?? -1) >= 0.25) cuts.push(round(i * every));
  });
  return cuts;
}

/** Picks moments spread over a clip, each a good frame and not on a cut. */
export function moments(clip: Footage, count: number): number[] {
  if (clip.still || !clip.frames.length) return [0];
  const picked = Array.from({ length: count }, (_, i) => {
    const a = (clip.seconds * i) / count, b = (clip.seconds * (i + 1)) / count;
    const inside = clip.frames.filter((f) => f.at >= a && f.at < b);
    const clear = inside.filter((f) => !clip.cuts.some((c) => Math.abs(c - f.at) < 0.2));
    return (clear.length ? clear : inside).sort((x, y) => y.good - x.good)[0]?.at;
  });
  return [...new Set(picked.filter((at) => at !== undefined))];
}

/** Shares out the stills we may send, so one long clip can't crowd out the others. */
export function share(wanted: number[], most: number): number[] {
  const given = wanted.map(() => 0);
  for (let left = most; left > 0;) {
    const open = wanted.map((w, i) => i).filter((i) => given[i] < wanted[i]);
    if (!open.length) break;
    for (const i of open) if (left > 0) { given[i]++; left--; }
  }
  return given;
}

/** Splits a spoken line into short captions, each with its share of the line's length. */
export function captions(text: string, room = 17): { text: string; from: number; to: number }[] {
  const rows: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = rows.at(-1);
    // A caption also ends where the voice pauses.
    if (last !== undefined && [...last, ...word].length < room && !/[.!?।…,]$/u.test(last)) rows[rows.length - 1] = `${last} ${word}`;
    else rows.push(word);
  }
  const all = rows.reduce((sum, r) => sum + r.length, 0);
  let at = 0;
  return rows.map((row) => { const from = at / all; at += row.length; return { text: row, from, to: at / all }; });
}
