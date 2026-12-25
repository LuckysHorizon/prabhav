"use client";

import { useSyncExternalStore } from "react";
import type { Actor } from "./actor.tsx";
import { silence } from "./sound.ts";

export type Mine = Actor & { key: string };

/**
 * The voice someone lent, shared by the home page, the dialogue studio and Shorts, so it is recorded once.
 * It lives only in this page's memory: closing or reloading the page forgets it.
 */
let mine: Mine | null = null;
const listeners = new Set<() => void>();

export function setMine(actor: Actor | null) {
  if (mine) silence(mine.key);
  mine = actor && { ...actor, key: crypto.randomUUID() };
  listeners.forEach((tell) => tell());
  return mine;
}

const listen = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };
export const useMine = () => useSyncExternalStore(listen, () => mine, () => null);
