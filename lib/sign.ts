import { createHmac, timingSafeEqual } from "node:crypto";
import { SarvamError } from "./sarvam.ts";
import type { Take } from "./types.ts";

function secret() {
  const value = process.env.SESSION_SECRET?.trim();
  if (!value || value.length < 32) throw new SarvamError("setup");
  return value;
}

const digest = (t: Omit<Take, "signature">) =>
  createHmac("sha256", secret())
    .update(JSON.stringify([
      "take", t.id, t.language, t.speaker, t.technique, t.text, t.meaning, t.note,
      t.delivery, t.beats.map((b) => [b.text, b.acted, b.emotion, b.sound]),
    ]))
    .digest("base64url");

/** Marks a take as written by us, so our voice route cannot be used to read out anything else. */
export const sign = (take: Omit<Take, "signature">): Take => ({ ...take, signature: digest(take) });

export function isOurs({ signature, ...take }: Take) {
  const expected = Buffer.from(digest(take));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
