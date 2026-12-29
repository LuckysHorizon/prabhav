"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./icons.tsx";

/** Choices most people never need, one press away. `says` tells what is inside. `needed` opens it, when a message asks for something in it. */
export function Extras({ name = "More choices", says, needed = false, children }: { name?: string; says: string; needed?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (needed) box.current!.open = true; }, [needed]);
  return <details ref={box} className="extras"><summary><span><strong>{name}</strong><small>{says}</small></span><Icon name="open" /></summary><div>{children}</div></details>;
}
/** Light running round a box you write in. Only its angle moves, so it costs a phone almost nothing. */
export const Ring = () => <i className="ring" aria-hidden="true"><b /></i>;
