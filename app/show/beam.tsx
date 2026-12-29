import type { CSSProperties } from "react";
import { agents, Logo } from "../logos.tsx";
import "./beam.css";

// After "Animated Beam 03" by Shadcn Space, with Prabhav at the hub and the agents that can connect around it.
// Drawn in a 300 by 300 box. One beam a second, so each reaches the hub as its ring pulses.
const middle = 150, reach = 112;
const spokes = agents.filter((a) => a.name !== "Another agent").map((agent, i, all) => {
  // From the top, clockwise.
  const angle = (i / all.length) * Math.PI * 2 - Math.PI / 2, x = middle + reach * Math.cos(angle), y = middle + reach * Math.sin(angle);
  return { ...agent, x, y, path: `M${x.toFixed(2)} ${y.toFixed(2)}L${middle} ${middle}` };
});

export function Beam() {
  return (
    <div className="beam">
      <svg viewBox="0 0 300 300" aria-hidden="true">
        <circle cx={middle} cy={middle} r={reach} />
        {spokes.map((s, i) => <g key={s.name}><path d={s.path} /><path className="beam-light" pathLength={100} d={s.path} style={{ "--i": i } as CSSProperties} /></g>)}
      </svg>
      <div className="beam-hub"><i aria-hidden="true" /><img src="/icon.svg" alt="" width={56} height={56} /></div>
      <ul>{spokes.map((s) => <li key={s.name} style={{ left: `${((s.x / 300) * 100).toFixed(2)}%`, top: `${((s.y / 300) * 100).toFixed(2)}%` }}><Logo src={s.logo} size={28} /><span>{s.name}</span></li>)}</ul>
    </div>
  );
}
