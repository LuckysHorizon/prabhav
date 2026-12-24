import { SarvamError } from "./sarvam.ts";
import { store as shared, type Store } from "./store.ts";

// Sarvam allows the main voice only four requests at a time for the whole account.
const places = 4;
// Longer than any recording can take, so a place is freed even if a server stops halfway.
const lease = 200;

/** Waits for one of the four places. Gives up after a while, so the backup voice can speak instead. */
export async function inTurn<T>(work: () => Promise<T>, store: Store = shared(), patience = 10_000): Promise<T> {
  const start = Date.now();
  let place: string | undefined;
  while (!place) {
    const first = Math.floor(Math.random() * places);
    for (let i = 0; i < places && !place; i++) {
      const key = `voice:${(first + i) % places}`;
      if (await store.claim(key, lease)) place = key;
    }
    if (place) break;
    if (Date.now() - start > patience) throw new SarvamError("busy");
    await new Promise((r) => setTimeout(r, 200 + Math.random() * 100));
  }
  try {
    return await work();
  } finally {
    await store.release(place).catch(() => {});
  }
}
