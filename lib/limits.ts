import { Refused } from "./http.ts";
import type { Store } from "./store.ts";

/**
 * Every limit is in rupees, because that is what we are protecting.
 * `most` is the highest likely cost of one request. `writes` is how many calls it makes to
 * the writing model, which Sarvam allows 50 times a minute for the whole account.
 */
export const kinds = {
  questions: { most: 0.03, writes: 0 },
  takes: { most: 0.45, writes: 4 },
  more: { most: 0.12, writes: 1 },
  rework: { most: 0.12, writes: 2 },
  short: { most: 0.6, writes: 2 },
  speak: { most: 0.3, writes: 0 },
  clone: { most: 0.3, writes: 0 },
  say: { most: 0.4, writes: 0 },
  listen: { most: 1.05, writes: 0 },
  voice: { most: 0.15, writes: 0 },
  same: { most: 0.6, writes: 0 },
  own: { most: 0.4, writes: 0 },
  words: { most: 0.15, writes: 2 },
  letters: { most: 0.9, writes: 1 },
  translate: { most: 0.02, writes: 0 },
  revoice: { most: 0.4, writes: 0 },
  script: { most: 0.25, writes: 2 },
  edit: { most: 0.6, writes: 2 },
  moments: { most: 0.5, writes: 2 },
  post: { most: 0.15, writes: 1 },
  describe: { most: 0.9, writes: 2 },
  look: { most: 0.2, writes: 1 },
  saathi: { most: 0.25, writes: 1 },
  agent: { most: 0.25, writes: 1 },
  reply: { most: 0.6, writes: 0 },
  access: { most: 0.6, writes: 1 },
  connector: { most: 0.15, writes: 2 },
  rehearse: { most: 5.7, writes: 1 },
  scan: { most: 0.7, writes: 0 },
  message: { most: 0.2, writes: 2 },
} as const;
export type Kind = keyof typeof kinds;

const setting = (name: string, normal: number) => {
  const value = Number(process.env[name]);
  return process.env[name]?.trim() && value >= 0 ? value : normal;
};
/** SPENDING_LIMITS=off lifts every limit in rupees for people using the site. What they spend is still counted. */
const lifted = () => process.env.SPENDING_LIMITS?.trim().toLowerCase() === "off";
/**
 * `total` is for good: it never starts again by itself. Raise TOTAL_BUDGET_INR to allow more. `device` and `network` are rupees a day.
 * The connector keeps its daily share even when the rest are lifted, because programs can call it without a bot check.
 */
export const caps = (kind?: Kind) => ({
  total: lifted() ? Infinity : setting("TOTAL_BUDGET_INR", 500),
  device: lifted() && kind !== "connector" ? Infinity : 12,
  network: lifted() && kind !== "connector" ? Infinity : 40,
  requestsPerMinute: 60,
  writesPerMinute: 45,
});

const again = "Your scene is saved on this device.";
const refusals = {
  budget: "Rate limit hit. Prabhav has used its whole budget for now, so it can't write or voice anything new. Takes you already have still play.",
  device: `Rate limit hit. You've used today's share of new lines. More open at midnight, India time. ${again}`,
  network: `Rate limit hit. People on your internet connection have used today's share of new lines. More open at midnight, India time. ${again}`,
  hurry: "Rate limit hit. That's a lot of requests at once. Wait a minute, then try again.",
  crowd: `Rate limit hit. Many writers are here right now. Your scene is safe. Try again in a minute.`,
};

export type Visitor = { device: string; network: string; judge: boolean };

const india = 5.5 * 60 * 60_000;
const dayLength = 24 * 60 * 60_000;
// Counters hold whole numbers, so money is counted in tenths of a paisa.
const units = (rupees: number) => Math.round(rupees * 1000);

/**
 * Sets aside the highest likely cost before any paid work, or refuses. Counting first and checking after
 * means many requests at the same moment can't all slip past a limit. Returns how to record the real cost.
 */
export async function admit(store: Store, kind: Kind, visitor: Visitor, extra = 0, now = Date.now()) {
  const cap = caps(kind);
  const day = Math.floor((now + india) / dayLength);
  const minute = Math.floor(now / 60_000);
  const nextDay = Math.ceil(((day + 1) * dayLength - india - now) / 1000);
  const { most, writes } = kinds[kind];
  const set = units(most + extra);
  const long = 26 * 60 * 60;
  const forGood = 400 * 24 * 60 * 60;

  const money = [
    { key: "rupees:total", cap: units(cap.total), why: refusals.budget, wait: 24 * 60 * 60, seconds: forGood },
    ...visitor.judge ? [] : [
      { key: `rupees:network:${visitor.network}:${day}`, cap: units(cap.network), why: refusals.network, wait: nextDay, seconds: long },
      { key: `rupees:device:${visitor.device}:${day}`, cap: units(cap.device), why: refusals.device, wait: nextDay, seconds: long },
    ],
  ].map((rule) => ({ ...rule, by: set }));
  const pace = [
    { key: `requests:${visitor.network}:${minute}`, by: 1, cap: cap.requestsPerMinute, why: refusals.hurry, wait: 60, seconds: 120 },
    ...writes ? [{ key: `writes:${minute}`, by: writes, cap: cap.writesPerMinute, why: refusals.crowd, wait: 60, seconds: 120 }] : [],
  ];
  const rules = [...pace, ...money];
  const totals = await store.add(rules.map(({ key, by, seconds }) => ({ key, by, seconds })));
  const over = rules.find((rule, i) => totals[i] > rule.cap);
  if (over) {
    // Asking again and again still counts towards the pace, but not towards the money.
    await store.add(rules.filter((r) => !r.key.startsWith("requests:")).map(({ key, by, seconds }) => ({ key, by: -by, seconds })));
    throw new Refused(over.why, over.wait);
  }

  let settled = false;
  return async (rupees: number) => {
    if (settled) return;
    settled = true;
    // If this fails, the higher amount stays counted, which is the safe side.
    await store.add(money.map(({ key, seconds }) => ({ key, by: units(rupees) - set, seconds }))).catch(() => {});
  };
}

/** Shortens an address to what one household or office shares. */
export function network(address: string) {
  const ip = address.trim().toLowerCase().replace(/^::ffff:(?=\d+\.)/, "");
  if (!ip.includes(":")) return ip;
  const [left, right] = ip.split("::");
  const head = left ? left.split(":") : [];
  const tail = right ? right.split(":") : [];
  const all = right === undefined ? head : [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill("0"), ...tail];
  return all.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "")).join(":");
}
