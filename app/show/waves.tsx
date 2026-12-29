"use client";

import { useEffect, useRef, type RefObject } from "react";
import "./waves.css";

/** How many bars a voice is drawn with. */
export const bars = 44;
/** A recording's measured loudness, one digit for each slice of it, stretched over the bars. */
export function shapeOf(digits: string, size = 1): number[] {
  return Array.from({ length: bars }, (_, i) => {
    const at = (i / (bars - 1)) * (digits.length - 1), low = Math.floor(at), high = Math.min(low + 1, digits.length - 1);
    return ((Number(digits[low]) * (high === low ? 1 : high - at) + Number(digits[high]) * (at - low)) / 9) * size;
  });
}

type Paint = (ink: CanvasRenderingContext2D, wide: number, high: number, time: number, step: number) => void;
/** Draws while it can be seen. With less motion asked for, it redraws only when what it shows has changed. */
function useInk(paint: RefObject<Paint>, news: unknown): RefObject<HTMLCanvasElement | null> {
  const canvas = useRef<HTMLCanvasElement>(null), wake = useRef<() => void>(() => {});
  useEffect(() => {
    const c = canvas.current!, ink = c.getContext("2d");
    if (!ink) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let id = 0, last = 0, seen = false;
    const draw = (now: number) => {
      const dots = Math.min(2, devicePixelRatio || 1), wide = c.clientWidth, high = c.clientHeight;
      if (c.width !== Math.round(wide * dots) || c.height !== Math.round(high * dots)) { c.width = Math.round(wide * dots); c.height = Math.round(high * dots); }
      ink.setTransform(dots, 0, 0, dots, 0, 0); ink.clearRect(0, 0, wide, high);
      paint.current(ink, wide, high, calm.matches ? 0 : now / 1000, calm.matches ? 1 : Math.min(0.05, (now - last) / 1000)); last = now;
      id = !calm.matches && seen && !document.hidden ? requestAnimationFrame(draw) : 0;
    };
    const go = () => { if (!id && seen && !document.hidden) id = requestAnimationFrame(draw); };
    wake.current = go;
    const sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }), sizes = new ResizeObserver(go);
    sight.observe(c); sizes.observe(c); document.addEventListener("visibilitychange", go); calm.addEventListener("change", go);
    return () => { cancelAnimationFrame(id); sight.disconnect(); sizes.disconnect(); document.removeEventListener("visibilitychange", go); calm.removeEventListener("change", go); wake.current = () => {}; };
  }, [paint]);
  useEffect(() => { wake.current(); }, [news]);
  return canvas;
}

const lobes = [["255,138,46", 0.92, 1, 0.7, 0.2], ["72,206,255", 1, -1, 0.55, 2.1], ["255,92,138", 0.7, 1, 0.95, 4.2], ["120,120,255", 0.8, -1, 0.8, 5.4]] as const;
const warm = [["255,255,255", 0.92, 1, 0.7, 0.2], ["51,51,204", 1, -1, 0.55, 2.1], ["255,240,222", 0.7, 1, 0.95, 4.2], ["120,96,255", 0.85, -1, 0.8, 5.4]] as const;
/** Coloured light that swells with a voice. After the Siri Wave on 21st.dev. `level` is 0 to 1. `sun` is for the orange panels, where added light would vanish. */
export function SiriWave({ level, news, sun }: { level: () => number; news?: unknown; sun?: boolean }) {
  const loud = useRef(0.1), paint = useRef<Paint>(() => {});
  paint.current = (ink, wide, high, time, step) => {
    loud.current += (Math.min(1, Math.max(0.07, level())) - loud.current) * (1 - Math.exp(-step * 9));
    const mid = high / 2, tall = mid * 0.94 * loud.current;
    ink.globalCompositeOperation = sun ? "source-over" : "lighter";
    for (const [colour, size, side, speed, from] of sun ? warm : lobes) {
      const at = wide * (0.5 + 0.19 * Math.sin(time * speed + from)), reach = wide * (0.17 + 0.035 * Math.sin(time * speed * 1.3 + from)), h = tall * size * (0.72 + 0.28 * Math.sin(time * speed * 1.9 + from));
      // The far side of each colour is a faint echo of the near one.
      for (const [way, part] of [[side, 1], [-side, 0.42]] as const) {
        const light = ink.createLinearGradient(0, mid, 0, mid - way * h * part);
        light.addColorStop(0, `rgba(${colour},0.5)`); light.addColorStop(0.75, `rgba(${colour},0.62)`); light.addColorStop(1, `rgba(${colour},0.95)`);
        ink.beginPath(); ink.moveTo(0, mid);
        for (let x = 0; x <= wide; x += 4) ink.lineTo(x, mid - way * h * part * Math.exp(-(((x - at) / reach) ** 2)) * Math.sin((Math.PI * x) / wide));
        ink.lineTo(wide, mid); ink.closePath(); ink.fillStyle = light; ink.fill();
      }
    }
    const line = ink.createLinearGradient(0, 0, wide, 0);
    line.addColorStop(0, "rgba(255,255,255,0)"); line.addColorStop(0.5, "rgba(255,255,255,0.9)"); line.addColorStop(1, "rgba(255,255,255,0)");
    ink.fillStyle = line; ink.fillRect(0, mid - 0.75, wide, 1.5);
    ink.globalCompositeOperation = "source-over";
  };
  const canvas = useInk(paint, news);
  return <canvas ref={canvas} className="siri-wave" aria-hidden="true" />;
}

/**
 * A voice as rounded bars: the real shape of its recording. It breathes while it waits, and beats where it's being heard.
 * `heard` says how far through the recording is, from 0 to 1, or -1 when nothing plays.
 */
export function Waveform({ shape, heard }: { shape: number[]; heard?: () => number }) {
  const now = useRef(shape.map(() => 0)), paint = useRef<Paint>(() => {});
  paint.current = (ink, wide, high, time, step) => {
    const at = heard?.() ?? -1, gap = wide / bars, thick = Math.min(7, gap * 0.58), said = ink.createLinearGradient(0, 0, wide, 0);
    said.addColorStop(0, "#3333cc"); said.addColorStop(1, "#7f86f2");
    shape.forEach((v, i) => {
      const near = at < 0 ? 0 : Math.exp(-(((i / bars - at) * 11) ** 2)), beat = at < 0 ? 0.9 + 0.1 * Math.sin(time * 1.7 + i * 0.38) : 0.82 + near * (0.4 + 0.22 * Math.sin(time * 15 + i * 1.7));
      now.current[i] += (v * beat - now.current[i]) * (1 - Math.exp(-step * 11));
      const tall = Math.max(thick, Math.min(1, now.current[i]) * high);
      ink.fillStyle = said; ink.globalAlpha = at < 0 || i / bars <= at ? 1 : 0.28;
      ink.beginPath(); ink.roundRect(i * gap + (gap - thick) / 2, (high - tall) / 2, thick, tall, thick / 2); ink.fill();
    });
    ink.globalAlpha = 1;
  };
  const canvas = useInk(paint, shape);
  return <canvas ref={canvas} className="waveform" aria-hidden="true" />;
}
