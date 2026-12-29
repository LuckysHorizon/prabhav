import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { SarvamError } from "./sarvam.ts";
import type { Use } from "./consent.ts";
import type { Draft, Take } from "./types.ts";

function secret() {
  const value = process.env.SESSION_SECRET?.trim();
  if (!value || value.length < 32) throw new SarvamError("setup");
  return value;
}

/** Our stamp on a value. `kind` keeps a stamp for one thing from being used on another. */
export const seal = (kind: string, ...value: unknown[]) =>
  createHmac("sha256", secret()).update(JSON.stringify([kind, ...value])).digest("base64url");

export function sealed(signature: string, kind: string, ...value: unknown[]) {
  const expected = Buffer.from(seal(kind, ...value));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

const takeParts = (t: Omit<Take, "signature">) => [
  t.id, t.language, t.speaker, t.technique, t.text, t.meaning, t.note,
  t.delivery, t.beats.map((b) => [b.text, b.acted, b.emotion, b.sound]),
];

/** Marks a take as written by us, so our voice route cannot be used to read out anything else. */
export const sign = (take: Omit<Take, "signature">): Take => ({ ...take, signature: seal("take", ...takeParts(take)) });
export const isOurs = ({ signature, ...take }: Take) => sealed(signature, "take", ...takeParts(take));

const draftParts = (d: Omit<Draft, "signature">) => [d.language, d.speaker, d.technique, d.text];
export const signDraft = (d: Omit<Draft, "signature">): Draft => ({ ...d, signature: seal("draft", ...draftParts(d)) });
export const isOurDraft = ({ signature, ...d }: Draft) => sealed(signature, "draft", ...draftParts(d));

/** Proof that this exact recording passed the permission check. "expiry.signature" */
const print = (clip: Buffer) => createHash("sha256").update(clip).digest("hex");
export function passFor(clip: Buffer, use: Use = "scene", now = Date.now()) {
  const until = now + 12 * 60 * 60_000;
  return `${until}.${seal("voice", use, print(clip), until)}`;
}
export function passFits(pass: string, clip: Buffer, use: Use = "scene", now = Date.now()) {
  const [until, signature = ""] = pass.split(".");
  return Number(until) > now && sealed(signature, "voice", use, print(clip), Number(until));
}
