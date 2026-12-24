import type { Take } from "../../lib/types.ts";
import type { Actor } from "./actor.tsx";
import { keepSound, readSound, type Stored } from "./library.ts";

export type Voice = { key: string; actor?: Actor };
export type Sound = Stored & { url: string };

/** Every sound made on this page, so a voice is never paid for twice. */
const made = new Map<string, Promise<Sound>>();
const name = (take: Take, voice: Voice) => `${take.id}|${voice.key}`;
const playable = (sound: Stored): Sound => ({ ...sound, url: URL.createObjectURL(sound.blob) });

async function request(take: Take, voice: Voice): Promise<Stored> {
  let sent: Promise<Response>;
  if (voice.actor) {
    const body = new FormData();
    body.set("take", JSON.stringify(take));
    body.set("pass", voice.actor.pass);
    body.set("clip", voice.actor.clip, "voice.wav");
    sent = fetch("/api/voice/speak", { method: "POST", body });
  } else {
    sent = fetch("/api/speak", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ take, voice: voice.key }),
    });
  }
  const response = await sent;
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "This take couldn't be made. Try again.");
  return { blob: await response.blob(), times: (response.headers.get("X-Beat-Times") ?? "0").split(",").map(Number) };
}

/** `fresh` makes a new recording even when there is one already. */
export function getSound(take: Take, voice: Voice, fresh = false): Promise<Sound> {
  const key = name(take, voice);
  const known = made.get(key);
  if (known && !fresh) return known;
  const making = (async () => {
    // An actor's voice is never written to this device, so it is gone when the page closes.
    const kept = fresh || voice.actor ? undefined : await readSound(key).catch(() => undefined);
    if (kept) return playable(kept);
    const sound = await request(take, voice);
    if (!voice.actor) keepSound(key, sound).catch(() => {});
    return playable(sound);
  })();
  made.set(key, making);
  making.then(
    () => { if (fresh) known?.then((old) => URL.revokeObjectURL(old.url), () => {}); },
    // A failed take can be tried again, and the recording from before is still there.
    () => { if (made.get(key) === making) { if (known) made.set(key, known); else made.delete(key); } },
  );
  return making;
}

/** Removes every sound made in one voice. */
export function silence(voice: string) {
  for (const [key, sound] of made) {
    if (!key.endsWith(`|${voice}`)) continue;
    sound.then((s) => URL.revokeObjectURL(s.url), () => {});
    made.delete(key);
  }
}
