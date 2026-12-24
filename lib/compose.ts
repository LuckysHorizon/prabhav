import type { ScannedScene } from "./types.ts";

/** Turns a scanned scene into a brief the writer can read and correct. */
export function compose(scene: ScannedScene, person: string, line?: string) {
  const ask = line
    ? `${person} says this line in the script now: "${line}"\nWrite a stronger line that does the same job in the scene.`
    : `Write a line for ${person}.`;
  const story = `${scene.title}\n${scene.story}`;
  const spoken = scene.lines.map((l) => `${l.by}: ${l.text}`);
  // The latest dialogue matters most, so the oldest goes first when space runs out.
  while (spoken.length && story.length + ask.length + spoken.join("\n").length > 3800) spoken.shift();
  return [story, spoken.length ? `Dialogue so far:\n${spoken.join("\n")}` : "", ask].filter(Boolean).join("\n\n").slice(0, 4000);
}
