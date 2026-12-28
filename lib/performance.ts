import type { Emotion } from "./types.ts";
import type { Said, Placed } from "./revoice.ts";

/** Compare active speech levels only within a speaker. Silence and typed lines have no level. */
export function dynamics(lines: Said[], seconds: number, pcm?: Int16Array, hz = 16000) {
  const levels = lines.map(({from,to}) => {
    if (!pcm) return null;
    const frames: number[] = [], step = Math.round(hz * .02);
    for (let i = Math.max(0, Math.round(from*hz)); i+step <= Math.min(pcm.length,to*hz); i+=step) {
      let sum = 0;
      for (let j=i; j<i+step; j++) sum += (pcm[j]/32768)**2;
      if (sum/step > 1e-5) frames.push(10*Math.log10(sum/step));
    }
    if (frames.length < 5) return null;
    frames.sort((a,b)=>a-b);
    return frames[Math.floor(frames.length*.65)];
  });
  return lines.map((line,i) => {
    const peers = levels.filter((v,j): v is number => v !== null && (lines[j].who ?? 0) === (line.who ?? 0));
    const level = levels[i];
    return { duration: line.to-line.from, pause: Math.max(0,(lines[i+1]?.from ?? seconds)-line.to),
      relative: level === null || peers.length < 2 ? null : Math.round(level-peers.reduce((a,b)=>a+b,0)/peers.length) };
  });
}

export function timingRisk(slot: Said, next: number, placed: Placed) {
  const drift = placed.from-slot.from, over = Math.max(0, placed.to-next);
  return { drift, over, review: Math.abs(drift) > .15 || over > .15 || placed.speed > 1.08 };
}

export function preserve(lines: Said[], previous: { said: Said[]; lines: {emotion: Emotion}[] } | null, translated: {text:string;emotion:Emotion}[]) {
  return translated.map((l,i) => previous && previous.said[i]?.from === lines[i].from && previous.said[i].text === lines[i].text && previous.said[i].who === lines[i].who
    ? { ...l, emotion: previous.lines[i].emotion } : l);
}
