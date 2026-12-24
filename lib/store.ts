import { SarvamError } from "./sarvam.ts";

/** Shared counters. Vercel runs many copies of the server, so counts can't live in one copy's memory. */
export type Store = {
  /** Adds to each counter in one step and returns the new totals. */
  add(changes: { key: string; by: number; seconds: number }[]): Promise<number[]>;
  /** True for the first caller only, until the time is up or `release` is called. */
  claim(key: string, seconds: number): Promise<boolean>;
  release(key: string): Promise<void>;
};

const address = () => (process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL)?.trim();
const token = () => (process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN)?.trim();
export const connected = () => Boolean(address() && token());

const reachable = <T>(work: Promise<T>) => work.catch((error) => {
  console.error(JSON.stringify({ event: "counters", problem: error instanceof Error ? error.name : "unknown" }));
  throw new SarvamError("setup");
});

/** Runs the commands together, so nobody can slip in between them. */
export function redis(prefix = "prabhav:"): Store {
  const run = (commands: (string | number)[][]) => reachable((async () => {
    const response = await fetch(`${address()}/multi-exec`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });
    const replies = await response.json();
    if (!response.ok || !Array.isArray(replies) || replies.some((r) => r.error)) throw new Error("refused");
    return replies.map((r) => r.result as unknown);
  })());
  return {
    async add(changes) {
      const replies = await run(changes.flatMap(({ key, by, seconds }) => [
        ["INCRBY", prefix + key, by], ["EXPIRE", prefix + key, seconds],
      ]));
      const totals = changes.map((_, i) => Number(replies[i * 2]));
      if (totals.some((t) => !Number.isFinite(t))) throw new SarvamError("setup");
      return totals;
    },
    claim: async (key, seconds) => (await run([["SET", prefix + key, 1, "NX", "EX", seconds]]))[0] === "OK",
    release: async (key) => void await run([["DEL", prefix + key]]),
  };
}

/** For one computer only: development and tests. */
export function memory(now = Date.now): Store {
  const kept = new Map<string, { value: number; until: number }>();
  const live = (key: string) => {
    const found = kept.get(key);
    return found && found.until > now() ? found : undefined;
  };
  return {
    add: async (changes) => changes.map(({ key, by, seconds }) => {
      const value = (live(key)?.value ?? 0) + by;
      kept.set(key, { value, until: now() + seconds * 1000 });
      return value;
    }),
    async claim(key, seconds) {
      if (live(key)) return false;
      kept.set(key, { value: 1, until: now() + seconds * 1000 });
      return true;
    },
    release: async (key) => void kept.delete(key),
  };
}

let shared: Store | undefined;
/** On the public site, no counters means no paid work. Carrying on without them could empty the account. */
export function store(): Store {
  if (shared) return shared;
  if (connected()) return (shared = redis());
  if (process.env.VERCEL) throw new SarvamError("setup");
  return (shared = memory());
}

/** Whether everything the studio needs is in place. */
export const ready = () => Boolean(
  process.env.SARVAM_API_KEY && process.env.SESSION_SECRET && (connected() || !process.env.VERCEL));
