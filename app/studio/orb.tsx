"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * Shows that the microphone hears you: rings slide in, and the sun swells with your voice. If nothing is heard for a while, it says so.
 * The idea and the listening rings are adapted from Voice Orb by OrbUI (MIT), drawn here on a plain canvas.
 */
export function Orb({ loud, size = 30, note = true }: { /** From 0 to 1. */ loud: RefObject<number>; size?: number; /** Say when nothing is heard. */ note?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), [lost, setLost] = useState(false);
  useEffect(() => {
    const c = canvas.current!, ink = c.getContext("2d"), still = matchMedia("(prefers-reduced-motion: reduce)").matches, dots = Math.min(3, devicePixelRatio || 1);
    c.width = c.height = Math.round(size * dots);
    let id = 0, level = 0, last = performance.now(), ring = 0, heard = last;
    const draw = (now: number) => {
      const gone = Math.min(0.1, (now - last) / 1000), half = c.width / 2;
      last = now;
      // Quick to rise and slow to fall, the way a voice feels.
      level += (loud.current - level) * Math.min(1, gone * (loud.current > level ? 18 : 6));
      if (loud.current > 0.06) heard = now;
      setLost(now - heard > 4000);
      ring = still ? 0.3 : (ring + (0.35 + level * 0.6) * gone) % 1;
      if (ink) {
        const r = half * (0.7 + 0.3 * level);
        ink.clearRect(0, 0, c.width, c.height);
        ink.save();
        ink.beginPath(); ink.arc(half, half, r, 0, 7); ink.fillStyle = "#ff7a1a"; ink.fill(); ink.clip();
        for (let k = 0; k < 3; k++) {
          const far = 1 - (ring + k / 3) % 1, bend = 0.05 + level * 0.16;
          ink.beginPath();
          for (let a = 0; a <= 48; a++) { const t = a / 48 * Math.PI * 2, d = r * far * (1 + bend * Math.sin(t * 3 + ring * 6 + k)); ink.lineTo(half + Math.cos(t) * d, half + Math.sin(t) * d); }
          ink.closePath(); ink.lineWidth = r * (0.1 + level * 0.08); ink.strokeStyle = `rgba(255, 241, 230, ${0.85 * Math.sin(far * Math.PI)})`; ink.stroke();
        }
        ink.restore();
      }
      id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [loud, size]);
  return (
    <>
      <canvas ref={canvas} className="orb" style={{ width: size, height: size }} aria-hidden="true" />
      {note && <span className="orb-note" role="status">{lost ? "We can’t hear you. Check your microphone." : ""}</span>}
    </>
  );
}
