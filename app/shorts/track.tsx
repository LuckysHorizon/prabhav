import type { Slot } from "../../lib/templates.ts";

/** A template drawn as its real rhythm: wide blocks are long parts, and the gaps inside them are cuts. */
export const Rhythm = ({ slots }: { slots: Slot[] }) => (
  <span className="rhythm" aria-hidden="true">
    {slots.map((s, i) => (
      <span key={i} style={{ flexGrow: s.seconds }}>
        {s.cuts.map((c, n) => <i key={n} style={{ flexGrow: Math.max(0.02, (s.cuts[n + 1] ?? 1) - c) }} />)}
      </span>
    ))}
  </span>
);

export const lengthOf = (slots: Slot[]) => Math.round(slots.reduce((sum, s) => sum + s.seconds, 0));
