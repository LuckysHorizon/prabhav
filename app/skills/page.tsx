import type { Metadata } from "next";
import Link from "next/link";
import { repo } from "../../lib/skills.ts";
import { Copy, Library } from "../agents/copy.tsx";
import { cards, groups } from "../agents/shelf.ts";
import { Logo, Owners, readers } from "../logos.tsx";
import { Shell } from "../studio/shell";
import "../agents/agents.css";

export const metadata: Metadata = { title: "Skills library | Prabhav", description: "Free skills that teach an AI agent to work with Indian languages, voices and video, mostly with Sarvam." };

export default function Page() {
  const list = cards();
  return (
    <Shell here="agents">
      <div className="agents">
        <header className="agents-top">
          <h1>Skills for Indian voices and video</h1>
          <p>{list.length} short guides for AI agents, from what we learned while building Prabhav. People can read them too.</p>
          <Copy text={`npx skills add ${repo}`} what="the command that adds every skill" />
          <p className="readers-title" id="readers">For agents that read the open Agent Skills format, such as</p>
          <ul className="readers" aria-labelledby="readers">{readers.map((r) => <li key={r.name}><Logo src={r.logo} size={26} />{r.name}</li>)}</ul>
        </header>
        <Library list={list} groups={groups} />
        <p className="aside">For complete code, use <a href="https://github.com/sarvamai/skills">Sarvam&rsquo;s own skills</a>. These build on them, and aren&rsquo;t an official Sarvam product. Want your agent to do the work here too? <Link href="/agents">Connect it to Prabhav</Link>.</p>
        <Owners />
      </div>
    </Shell>
  );
}
