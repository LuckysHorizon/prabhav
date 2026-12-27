"use client";

import { useEffect, useRef, type RefObject } from "react";

/** How the orb should move now. `heard` is the person's voice and `said` is Saathi's, both from 0 to 1. */
export type Mood = { heard: number; said: number; busy: boolean; asleep: boolean };

const corners = "attribute vec2 at; varying vec2 v; void main() { v = at; gl_Position = vec4(at, 0.0, 1.0); }";
const sun = `precision mediump float;
varying vec2 v; uniform float t, heard, said, busy, asleep, px;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
void main() {
  float r = length(v), a = atan(v.y, v.x), loud = max(heard, said);
  // The edge gives a little with every voice.
  float edge = 0.86 + 0.08 * loud + 0.035 * loud * sin(a * 3.0 + t * 3.0) + 0.02 * sin(a * 2.0 - t * 1.3);
  float turn = t * 0.35 + busy * r * 2.2 * sin(t * 0.9);
  vec2 p = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * v * (1.25 + 0.4 * loud);
  vec2 warp = vec2(noise(p * 1.6 + t * 0.5), noise(p * 1.6 + 7.3 - t * 0.42));
  float flow = noise(p * 1.5 + warp * (1.7 + 1.6 * loud) + vec2(0.0, t * 0.22));
  // Rings run inwards while it hears, outwards while it speaks.
  float rings = smoothstep(0.45, 1.0, sin((r * 9.0 + (heard > said ? 1.0 : -1.0) * t * 5.0) + flow * 3.0)) * loud * 0.5;
  float light = clamp(smoothstep(0.22, 0.86, flow) + rings - r * 0.12, 0.0, 1.0);
  vec3 c = light < 0.5 ? mix(vec3(0.84, 0.27, 0.02), vec3(1.0, 0.478, 0.10), light * 2.0) : mix(vec3(1.0, 0.478, 0.10), vec3(1.0, 0.92, 0.82), light * 2.0 - 1.0);
  c += 0.22 * smoothstep(0.75, 0.0, length(v - vec2(-0.28, 0.42)));
  c = mix(c, vec3(0.49, 0.50, 0.60) * (0.6 + 0.5 * light), asleep);
  float cover = 1.0 - smoothstep(edge - px, edge + px, r);
  gl_FragColor = vec4(c * cover, cover);
}`;

/**
 * Saathi's face: a small sun that takes in your voice, gives out its own, and churns while it works.
 * The idea of one orb for both voices is adapted from Orb by ElevenLabs UI (MIT), written here as one small shader, without three.js.
 * With no `mood` it draws a single picture and rests, so an unused button costs nothing.
 */
export function Sun({ size, mood }: { size: number; mood?: () => Mood }) {
  const canvas = useRef<HTMLCanvasElement>(null), latest = useRef(mood);
  useEffect(() => { latest.current = mood; });
  useEffect(() => {
    const c = canvas.current!, gl = c.getContext("webgl", { premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) return;
    c.width = c.height = Math.round(size * Math.min(3, devicePixelRatio || 1));
    const program = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, corners], [gl.FRAGMENT_SHADER, sun]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, "at");
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, c.width, c.height);
    const place = Object.fromEntries(["t", "heard", "said", "busy", "asleep", "px"].map((n) => [n, gl.getUniformLocation(program, n)])), now = { heard: 0, said: 0, busy: 0, asleep: 0 };
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let id = 0, last = performance.now(), time = 4;
    const draw = (when: number) => {
      const gone = Math.min(0.1, (when - last) / 1000), m = latest.current?.();
      last = when;
      if (m) {
        // Quick to rise and slow to fall, the way a voice feels.
        const near = (from: number, to: number) => from + (to - from) * Math.min(1, gone * (to > from ? 16 : 6));
        now.heard = near(now.heard, m.heard); now.said = near(now.said, m.said); now.busy = near(now.busy, Number(m.busy)); now.asleep = near(now.asleep, Number(m.asleep));
        if (!still) time += gone * (m.asleep ? 0.1 : 0.55 + now.busy * 1.5 + (now.heard + now.said) * 1.2);
      }
      gl.uniform1f(place.t, time); gl.uniform1f(place.px, 2.5 / c.width);
      for (const k of ["heard", "said", "busy", "asleep"] as const) gl.uniform1f(place[k], now[k]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (latest.current) id = requestAnimationFrame(draw);
    };
    draw(last);
    return () => { cancelAnimationFrame(id); };
  }, [size]);
  return <canvas ref={canvas} className="va-sun" style={{ width: size, height: size }} aria-hidden="true" />;
}

/** The voice as it comes in, moving left. The idea is adapted from Live Waveform by ElevenLabs UI (MIT). */
export function Wave({ level }: { level: RefObject<number> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current!, ink = c.getContext("2d")!, dots = Math.min(3, devicePixelRatio || 1), box = c.getBoundingClientRect();
    c.width = box.width * dots; c.height = box.height * dots;
    const step = 6 * dots, wide = 3 * dots, bars: number[] = Array(Math.ceil(c.width / step)).fill(0.05);
    let id = 0, last = 0;
    const draw = (now: number) => {
      id = requestAnimationFrame(draw);
      if (now - last < 45) return;
      last = now;
      bars.push(Math.max(0.07, Math.min(1, level.current * (0.75 + Math.random() * 0.35)))); bars.shift();
      ink.clearRect(0, 0, c.width, c.height);
      bars.forEach((b, i) => {
        const tall = Math.max(wide, b * c.height);
        ink.fillStyle = `rgba(255, 255, 255, ${0.25 + 0.75 * i / bars.length})`;
        ink.beginPath(); ink.roundRect(i * step, (c.height - tall) / 2, wide, tall, wide / 2); ink.fill();
      });
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [level]);
  return <canvas ref={canvas} className="va-wave" aria-hidden="true" />;
}
